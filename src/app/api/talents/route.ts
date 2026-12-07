import { NextRequest } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { createServerAdminClient } from "@/lib/supabase/server";
import { sanitizeString, jsonResponse, errorResponse } from "@/lib/server/security";
import { checkRateLimit } from "@/lib/server/rate-limit";

export async function GET(req: NextRequest) {
  try {
    const rateCheck = checkRateLimit(req, "read");
    if (!rateCheck.allowed) {
      return errorResponse("Too many requests", 429, { retryAfter: rateCheck.retryAfter });
    }

    const { searchParams } = new URL(req.url);
    const query = sanitizeString(searchParams.get("q"), 80).toLowerCase();
    const skillFilter = sanitizeString(searchParams.get("skill"), 50).toLowerCase();
    const schoolFilter = sanitizeString(searchParams.get("school"), 80).toLowerCase();

    const supabase = createServerAdminClient();

    // 1. Fetch talent profiles with joined public accounts
    const { data: rows, error } = await supabase
      .from("talent_profiles")
      .select(`
        user_id,
        headline,
        school,
        course,
        remote_work,
        onsite_work,
        hybrid_work,
        profile:account_profiles!talent_profiles_user_id_fkey(
          id,
          display_name,
          avatar_color,
          avatar_path,
          banner_path,
          location,
          profile_visible
        )
      `)
      .limit(100);

    if (error || !rows) {
      return errorResponse(error?.message || "Failed to load talents", 500);
    }

    // 2. Fetch talent skills, reviews, verified submissions, and completed proven contracts
    const [
      { data: skillsRows },
      { data: reviewsRows },
      { data: verifRows },
      { data: completedContractsRows },
    ] = await Promise.all([
      supabase
        .from("talent_skills")
        .select("talent_id, proficiency, skill:catalog_skills(name)"),
      supabase
        .from("review_project_reviews")
        .select("reviewee_id, rating")
        .eq("status", "published"),
      supabase
        .from("verification_submissions")
        .select("talent_id, status, score, answers, expires_at, assessment:verification_assessments(title, skill:catalog_skills(name))")
        .eq("status", "verified"),
      supabase
        .from("project_contracts")
        .select(`
          id,
          talent_id,
          project:project_listings(
            required_skills:project_required_skills(skill:catalog_skills(name))
          )
        `)
        .eq("status", "completed"),
    ]);

    const contractIds = (completedContractsRows || []).map((c: any) => c.id);
    const provenContractIds = new Set<string>();
    if (contractIds.length > 0) {
      const [{ data: delivs }, { data: revs }] = await Promise.all([
        supabase
          .from("workspace_deliverables")
          .select("contract_id")
          .in("contract_id", contractIds)
          .eq("status", "approved"),
        supabase
          .from("review_project_reviews")
          .select("contract_id")
          .in("contract_id", contractIds)
          .eq("status", "published"),
      ]);
      for (const d of delivs || []) provenContractIds.add(d.contract_id);
      for (const r of revs || []) provenContractIds.add(r.contract_id);
    }

    const skillMap = new Map<string, string[]>();
    for (const sr of skillsRows || []) {
      const list = skillMap.get(sr.talent_id) || [];
      const sName = (sr.skill as any)?.name;
      if (sName) list.push(sName);
      skillMap.set(sr.talent_id, list);
    }

    const ratingsMap = new Map<string, { total: number; count: number }>();
    for (const r of reviewsRows || []) {
      const curr = ratingsMap.get(r.reviewee_id) || { total: 0, count: 0 };
      curr.total += Number(r.rating || 5);
      curr.count += 1;
      ratingsMap.set(r.reviewee_id, curr);
    }

    const nowMs = Date.now();
    const verifMap = new Map<string, any[]>();
    for (const v of verifRows || []) {
      if (v.expires_at && Date.parse(v.expires_at) <= nowMs) continue;
      const list = verifMap.get(v.talent_id) || [];
      list.push(v);
      verifMap.set(v.talent_id, list);
    }

    const completedCountMap = new Map<string, number>();
    const contractProvenMap = new Map<string, Set<string>>();
    for (const c of completedContractsRows || []) {
      completedCountMap.set(c.talent_id, (completedCountMap.get(c.talent_id) || 0) + 1);
      if (provenContractIds.has(c.id)) {
        const set = contractProvenMap.get(c.talent_id) || new Set<string>();
        const reqSkills = (c.project as any)?.required_skills || [];
        for (const rs of reqSkills) {
          const sName = rs?.skill?.name;
          if (sName) set.add(sName);
        }
        contractProvenMap.set(c.talent_id, set);
      }
    }

    // Filter public-visible profiles only
    let talents = rows
      .filter((r: any) => r.profile && r.profile.profile_visible !== false)
      .map((r: any) => {
        const name = r.profile.display_name || "GAWA Talent";
        const skills = skillMap.get(r.user_id) || [];
        const rStats = ratingsMap.get(r.user_id);
        const rating = rStats && rStats.count > 0 ? Number((rStats.total / rStats.count).toFixed(1)) : 0;
        const verifiedList = verifMap.get(r.user_id) || [];
        const provenSet = new Set<string>(contractProvenMap.get(r.user_id) || []);

        const verifiedSkills = verifiedList.map((v: any) => {
          const ans = v.answers && typeof v.answers === "object" ? v.answers : {};
          const isPortfolioProof = ans.proof_kind === "portfolio_proof";
          const skillName =
            ans.skill_name ||
            v.assessment?.skill?.name ||
            v.assessment?.title ||
            "Skill";
          if (isPortfolioProof) provenSet.add(skillName);
          return {
            title: v.assessment?.title || skillName,
            skillName,
            kind: isPortfolioProof ? "portfolio_proof" : "assessment",
            score: v.score != null ? Number(v.score) : null,
          };
        });

        const provenSkills = Array.from(provenSet);

        return {
          id: r.user_id,
          name,
          role: r.headline || r.course || "Emerging Talent",
          school: r.school || r.profile.location || "Philippines",
          course: r.course || "",
          location: r.profile.location || "Philippines",
          skills,
          verifiedSkills,
          provenSkills,
          isVerified: verifiedSkills.length > 0 || provenSkills.length > 0,
          isProjectProven: provenSkills.length > 0,
          projects: completedCountMap.get(r.user_id) || 0,
          rating,
          reviewCount: rStats?.count || 0,
          color: r.profile.avatar_color || "#087EAD",
          avatarUrl: r.profile.avatar_path || null,
          bannerUrl: r.profile.banner_path || null,
          workSetup: r.remote_work ? "remote" : r.hybrid_work ? "hybrid" : "onsite",
        };
      });

    // Apply filters
    if (query) {
      talents = talents.filter(
        (t) =>
          t.name.toLowerCase().includes(query) ||
          t.role.toLowerCase().includes(query) ||
          t.school.toLowerCase().includes(query) ||
          t.skills.some((s) => s.toLowerCase().includes(query))
      );
    }

    if (skillFilter) {
      talents = talents.filter((t) =>
        t.skills.some((s) => s.toLowerCase().includes(skillFilter))
      );
    }

    if (schoolFilter) {
      talents = talents.filter((t) =>
        t.school.toLowerCase().includes(schoolFilter)
      );
    }

    return jsonResponse({ talents });
  } catch (err: any) {
    console.error("[GET /api/talents error]:", err);
    return errorResponse("Internal server error", 500);
  }
}
