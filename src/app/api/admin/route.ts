import { NextRequest } from "next/server";
import { requireAdmin } from "@/lib/server/auth";
import { createServerAdminClient } from "@/lib/supabase/server";
import {
  isValidUUID,
  sanitizeString,
  sanitizeMultiline,
  validateEnum,
  jsonResponse,
  errorResponse,
} from "@/lib/server/security";
import { logAuditEvent } from "@/lib/server/audit";
import { IS_ADMIN_PORTAL } from "@/lib/portal";

export async function GET(req: NextRequest) {
  if (!IS_ADMIN_PORTAL) {
    return errorResponse("Admin API is only available on the GAWA Admin Portal.", 403);
  }
  try {
    const { caller, error: authErr } = await requireAdmin(req, "read");
    if (authErr || !caller) return authErr!;

    const supabase = createServerAdminClient();

    const [
      { data: allProfiles },
      { data: allRoles },
      { data: allStatuses },
      { data: allBusinesses },
      { data: allProjects },
      { data: allModeration },
      { data: allAuditEvents },
      { data: allReports },
      { data: allVerifications },
      { data: allBusinessVerifs },
      { data: allSupportTickets },
      { data: allContracts },
      { data: allBillingTx },
      { data: allEscrow },
      { data: allApplications },
      { data: allReviews },
      { data: allPlatformSettings },
    ] = await Promise.all([
      supabase
        .from("account_profiles")
        .select("id, display_name, location, avatar_color, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase.from("account_roles").select("user_id, role"),
      supabase.from("account_statuses").select("user_id, status, reason"),
      supabase.from("business_profiles").select("id, owner_id, name"),
      supabase
        .from("project_listings")
        .select("id, business_id, title, budget, status, created_at")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase.from("project_moderation").select("project_id, status, featured"),
      supabase
        .from("admin_audit_events")
        .select("id, actor_id, action, entity_table, entity_id, details, created_at")
        .order("created_at", { ascending: false })
        .limit(25),
      supabase
        .from("moderation_reports")
        .select(`
          id,
          reporter_id,
          reported_user_id,
          project_id,
          reason,
          details,
          status,
          created_at
        `)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("verification_submissions")
        .select(`
          id,
          talent_id,
          status,
          score,
          answers,
          evidence_paths,
          review_notes,
          submitted_at,
          reviewed_at,
          expires_at,
          created_at,
          assessment:verification_assessments(title, is_active, skill:catalog_skills(name))
        `)
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("business_verifications")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(50),
      supabase
        .from("support_tickets")
        .select("id, status")
        .in("status", ["open", "in_progress"]),
      supabase
        .from("project_contracts")
        .select("id, project_id, talent_id, agreed_amount, platform_fee_rate, status, starts_at, due_at, completed_at, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("billing_transactions")
        .select("id, contract_id, kind, status, amount, currency, provider, provider_reference, processed_at, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("billing_escrow_accounts")
        .select("contract_id, funded_amount, released_amount, refunded_amount, updated_at"),
      supabase
        .from("project_applications")
        .select("id, project_id, talent_id, status, proposed_budget, submitted_at, created_at")
        .order("created_at", { ascending: false })
        .limit(200),
      supabase
        .from("review_project_reviews")
        .select("id, contract_id, reviewer_id, reviewee_id, rating, status, created_at")
        .order("created_at", { ascending: false })
        .limit(100),
      supabase
        .from("platform_settings")
        .select("key, value, description, updated_at")
        .order("key", { ascending: true }),
    ]);

    const roleMap = new Map<string, string>();
    for (const r of allRoles || []) {
      if (r.role === "admin" || !roleMap.has(r.user_id)) {
        roleMap.set(r.user_id, r.role);
      }
    }

    const statusMap = new Map<string, string>();
    for (const s of allStatuses || []) {
      statusMap.set(s.user_id, s.status);
    }

    const bizMap = new Map<string, string>();
    for (const b of allBusinesses || []) {
      bizMap.set(b.id, b.name);
    }

    const modMap = new Map<string, any>();
    for (const m of allModeration || []) {
      modMap.set(m.project_id, m);
    }

    const profileMap = new Map<string, string>();
    for (const p of allProfiles || []) {
      profileMap.set(p.id, p.display_name);
    }

    const users = (allProfiles || []).map((p) => ({
      id: p.id,
      displayName: p.display_name,
      role: roleMap.get(p.id) || "talent",
      status: statusMap.get(p.id) || "active",
      location: p.location || "Philippines",
      createdAt: p.created_at,
    }));

    const projectsWithMod = (allProjects || []).map((p) => {
      const mod = modMap.get(p.id);
      return {
        id: p.id,
        title: p.title,
        businessName: bizMap.get(p.business_id) || "Business",
        budget: p.budget,
        status: p.status,
        moderationStatus: mod?.status || "pending",
        isFeatured: mod?.featured || false,
        createdAt: p.created_at,
      };
    });

    const totalProjectValue = (allProjects || []).reduce(
      (sum, p) => sum + Number(p.budget || 0),
      0
    );

    const enrichedVerifications = await Promise.all(
      (allVerifications || []).map(async (v: any) => {
        const ans = v.answers && typeof v.answers === "object" ? v.answers : {};
        const isPortfolioProof = ans.proof_kind === "portfolio_proof";
        const paths: string[] = Array.isArray(v.evidence_paths) ? v.evidence_paths : [];
        const evidenceFiles = isPortfolioProof
          ? await Promise.all(
              paths.map(async (storagePath, idx) => {
                const { data } = await supabase.storage
                  .from("gawa-portfolio")
                  .createSignedUrl(storagePath, 3600);
                const fallbackName = storagePath.split("/").pop() || `proof-${idx + 1}`;
                return {
                  storage_path: storagePath,
                  name:
                    Array.isArray(ans.asset_names) && ans.asset_names[idx]
                      ? ans.asset_names[idx]
                      : fallbackName,
                  signed_url: data?.signedUrl || null,
                };
              })
            )
          : [];
        let resumeFile: { storage_path: string; name: string; signed_url: string | null } | null = null;
        if (ans.resume_path) {
          const { data: resSigned } = await supabase.storage
            .from("gawa-verification-evidence")
            .createSignedUrl(ans.resume_path, 3600);
          resumeFile = {
            storage_path: ans.resume_path,
            name: ans.resume_name || "Resume / CV",
            signed_url: resSigned?.signedUrl || null,
          };
        }
        return {
          id: v.id,
          talentId: v.talent_id,
          talentName: profileMap.get(v.talent_id) || "Talent Member",
          assessmentTitle: v.assessment?.title || "Skill Verification",
          skillName:
            ans.skill_name ||
            v.assessment?.skill?.name ||
            v.assessment?.title ||
            "Skill",
          proofKind: isPortfolioProof ? "portfolio_proof" : "assessment",
          portfolioTitle: ans.portfolio_title || null,
          roleSummary: ans.role_summary || null,
          externalUrl: ans.external_url || null,
          resumeFile,
          evidenceFiles,
          reviewNotes: v.review_notes || null,
          status: v.status,
          score: v.score != null ? Number(v.score) : null,
          submittedAt: v.submitted_at || v.created_at,
          reviewedAt: v.reviewed_at || null,
          expiresAt: v.expires_at,
        };
      })
    );

    const enrichedReports = (allReports || []).map((rep: any) => ({
      id: rep.id,
      reporterName: profileMap.get(rep.reporter_id) || "Member",
      reason: rep.reason,
      details: rep.details || "",
      status: rep.status,
      createdAt: rep.created_at,
    }));

    const enrichedAudit = (allAuditEvents || []).map((ev: any) => ({
      id: ev.id,
      actorName: profileMap.get(ev.actor_id) || "Member",
      action: ev.action,
      entityTable: ev.entity_table,
      details: ev.details,
      createdAt: ev.created_at,
    }));

    const enrichedBusinessVerifs = await Promise.all(
      (allBusinessVerifs || []).map(async (bv: any) => {
        const rawDocs = Array.isArray(bv.documents) ? bv.documents : [];
        const docsWithUrls = await Promise.all(
          rawDocs.map(async (d: any) => {
            if (!d.storage_path) return d;
            const { data } = await supabase.storage
              .from("gawa-verification-evidence")
              .createSignedUrl(d.storage_path, 3600);
            return { ...d, signed_url: data?.signedUrl || null };
          })
        );
        return {
          ...bv,
          businessName: bizMap.get(bv.business_id) || "Business",
          documents: docsWithUrls,
        };
      })
    );

    const projectMap = new Map<string, any>();
    for (const p of allProjects || []) {
      projectMap.set(p.id, p);
    }

    const escrowMap = new Map<string, any>();
    for (const e of allEscrow || []) {
      escrowMap.set(e.contract_id, e);
    }

    const contractMap = new Map<string, any>();
    const enrichedContracts = (allContracts || []).map((c: any) => {
      const proj = projectMap.get(c.project_id);
      const escrow = escrowMap.get(c.id);
      const row = {
        id: c.id,
        projectId: c.project_id,
        projectTitle: proj?.title || "Project Contract",
        businessName: proj ? bizMap.get(proj.business_id) || "Business" : "Business",
        talentName: profileMap.get(c.talent_id) || "Talent",
        agreedAmount: Number(c.agreed_amount || 0),
        platformFeeRate: Number(c.platform_fee_rate ?? 0.05),
        status: c.status,
        fundedAmount: Number(escrow?.funded_amount || 0),
        releasedAmount: Number(escrow?.released_amount || 0),
        refundedAmount: Number(escrow?.refunded_amount || 0),
        createdAt: c.created_at,
        completedAt: c.completed_at,
      };
      contractMap.set(c.id, row);
      return row;
    });

    const enrichedTransactions = (allBillingTx || []).map((tx: any) => {
      const contract = contractMap.get(tx.contract_id);
      return {
        id: tx.id,
        contractId: tx.contract_id,
        projectTitle: contract?.projectTitle || "Platform Contract",
        businessName: contract?.businessName || "Business",
        talentName: contract?.talentName || "Talent",
        kind: tx.kind,
        status: tx.status,
        amount: Number(tx.amount || 0),
        currency: tx.currency || "PHP",
        provider: tx.provider || "escrow",
        providerReference: tx.provider_reference || null,
        processedAt: tx.processed_at || tx.created_at,
        createdAt: tx.created_at,
      };
    });

    const totalCommitted = enrichedContracts.reduce((s, c) => s + c.agreedAmount, 0);
    const totalFunded = enrichedContracts.reduce((s, c) => s + c.fundedAmount, 0);
    const totalReleased = enrichedContracts.reduce((s, c) => s + c.releasedAmount, 0);
    const totalRefunded = enrichedContracts.reduce((s, c) => s + c.refundedAmount, 0);
    const inEscrow = Math.max(0, totalFunded - totalReleased - totalRefunded);
    const platformFees = Math.round(
      enrichedContracts.reduce((s, c) => s + c.agreedAmount * c.platformFeeRate, 0)
    );

    // Build 6-month platform activity series
    const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const nowDate = new Date();
    const monthlySeries = Array.from({ length: 6 }, (_, idx) => {
      const d = new Date(nowDate.getFullYear(), nowDate.getMonth() - (5 - idx), 1);
      const year = d.getFullYear();
      const month = d.getMonth();
      const inMonth = (iso?: string | null) => {
        if (!iso) return false;
        const dt = new Date(iso);
        return dt.getFullYear() === year && dt.getMonth() === month;
      };
      return {
        label: monthNames[month],
        users: (allProfiles || []).filter((u: any) => inMonth(u.created_at)).length,
        projects: (allProjects || []).filter((p: any) => inMonth(p.created_at)).length,
        applications: (allApplications || []).filter((a: any) => inMonth(a.submitted_at || a.created_at)).length,
      };
    });

    const avgRating =
      (allReviews || []).length > 0
        ? Number(
            (
              (allReviews || []).reduce((s: number, r: any) => s + Number(r.rating || 0), 0) /
              (allReviews || []).length
            ).toFixed(2)
          )
        : 0;

    return jsonResponse({
      metrics: {
        totalUsers: (allProfiles || []).length,
        talentsCount: (allRoles || []).filter((r) => r.role === "talent").length,
        businessesCount: (allBusinesses || []).length,
        activeProjectsCount: (allProjects || []).filter(
          (p) => p.status === "published" || p.status === "active"
        ).length,
        totalProjectValue,
        openReportsCount: (allReports || []).filter(
          (r) => r.status === "open" || r.status === "investigating"
        ).length,
        pendingVerifications: (allVerifications || []).filter(
          (v: any) => v.status === "submitted" || v.status === "in_review"
        ).length,
        pendingModeration: (allModeration || []).filter((m) => m.status === "pending").length,
        pendingBusinessVerifications: (allBusinessVerifs || []).filter(
          (bv: any) => bv.status === "pending"
        ).length,
        openSupportTickets: (allSupportTickets || []).length,
      },
      users,
      projects: projectsWithMod,
      reports: enrichedReports,
      auditEvents: enrichedAudit,
      verifications: enrichedVerifications,
      businessVerifications: enrichedBusinessVerifs,
      transactions: {
        summary: {
          totalCommitted,
          totalFunded,
          inEscrow,
          totalReleased,
          totalRefunded,
          platformFees,
          activeContracts: enrichedContracts.filter((c) => c.status === "active").length,
          completedContracts: enrichedContracts.filter((c) => c.status === "completed").length,
          transactionCount: enrichedTransactions.length,
        },
        contracts: enrichedContracts,
        items: enrichedTransactions,
      },
      analytics: {
        monthlySeries,
        totalApplications: (allApplications || []).length,
        totalContracts: enrichedContracts.length,
        totalGMV: totalCommitted,
        avgRating,
        reviewsCount: (allReviews || []).length,
        roleBreakdown: {
          talent: (allRoles || []).filter((r) => r.role === "talent").length,
          business: (allRoles || []).filter((r) => r.role === "business").length,
          admin: (allRoles || []).filter((r) => r.role === "admin").length,
        },
        projectStatusBreakdown: {
          active: (allProjects || []).filter((p) => p.status === "published" || p.status === "active").length,
          completed: (allProjects || []).filter((p) => p.status === "completed").length,
          draft: (allProjects || []).filter((p) => p.status === "draft").length,
          other: (allProjects || []).filter(
            (p) => !["published", "active", "completed", "draft"].includes(p.status)
          ).length,
        },
        verificationBreakdown: {
          skillsVerified: (allVerifications || []).filter((v: any) => v.status === "verified").length,
          skillsPending: (allVerifications || []).filter(
            (v: any) => v.status === "submitted" || v.status === "in_review"
          ).length,
          businessesVerified: (allBusinessVerifs || []).filter((b: any) => b.status === "verified").length,
          businessesPending: (allBusinessVerifs || []).filter((b: any) => b.status === "pending").length,
        },
      },
      platformSettings: (allPlatformSettings || []).map((s: any) => ({
        key: s.key,
        value: s.value,
        description: s.description || "",
        updatedAt: s.updated_at,
      })),
    });
  } catch (err: any) {
    console.error("[GET /api/admin error]:", err);
    return errorResponse("Internal server error", 500);
  }
}

export async function POST(req: NextRequest) {
  if (!IS_ADMIN_PORTAL) {
    return errorResponse("Admin API is only available on the GAWA Admin Portal.", 403);
  }
  try {
    const { caller, error: authErr } = await requireAdmin(req, "sensitive");
    if (authErr || !caller) return authErr!;

    const body = await req.json();
    const { action } = body;
    const supabase = createServerAdminClient();

    // 1. MODERATE PROJECT LISTING
    if (action === "moderate_listing") {
      const { project_id, status: modStatus, featured } = body;

      if (!isValidUUID(project_id)) {
        return errorResponse("Valid project_id is required", 400);
      }

      const validStatus = validateEnum(
        modStatus,
        ["pending", "approved", "rejected", "hidden"] as const
      );
      if (!validStatus) {
        return errorResponse("Invalid moderation status", 400);
      }

      await supabase.from("project_moderation").upsert({
        project_id,
        status: validStatus,
        featured: Boolean(featured),
        reviewed_by: caller.id,
        reviewed_at: new Date().toISOString(),
      });

      await logAuditEvent({
        actorId: caller.id,
        action: `admin.moderate_listing.${validStatus}`,
        entityTable: "project_moderation",
        entityId: project_id,
        details: { status: validStatus, featured: Boolean(featured) },
      });

      return jsonResponse({ success: true, status: validStatus });
    }

    // 2. TOGGLE USER ACCOUNT STATUS
    if (action === "toggle_user_status") {
      const { user_id, status: userStatus, reason } = body;

      if (!isValidUUID(user_id)) {
        return errorResponse("Valid user_id is required", 400);
      }

      if (user_id === caller.id) {
        return errorResponse("Admins cannot suspend their own account", 400);
      }

      const validStatus = validateEnum(
        userStatus,
        ["active", "suspended", "closed"] as const
      );
      if (!validStatus) {
        return errorResponse("Invalid status value", 400);
      }

      const cleanReason = sanitizeString(reason, 255);

      await supabase
        .from("account_statuses")
        .update({
          status: validStatus,
          reason: cleanReason || null,
        })
        .eq("user_id", user_id);

      await logAuditEvent({
        actorId: caller.id,
        action: `admin.user_status.${validStatus}`,
        entityTable: "account_statuses",
        entityId: user_id,
        details: { status: validStatus, reason: cleanReason },
      });

      return jsonResponse({ success: true, status: validStatus });
    }

    // 3. RESOLVE MODERATION REPORT
    if (action === "resolve_report") {
      const { report_id, status: repStatus, resolution } = body;

      if (!isValidUUID(report_id)) {
        return errorResponse("Valid report_id is required", 400);
      }

      const validStatus = validateEnum(
        repStatus,
        ["investigating", "resolved", "dismissed"] as const
      );
      if (!validStatus) {
        return errorResponse("Invalid report status", 400);
      }

      const cleanResolution = sanitizeMultiline(resolution, 1000);

      await supabase
        .from("moderation_reports")
        .update({
          status: validStatus,
          assigned_admin_id: caller.id,
          resolution: cleanResolution || null,
          resolved_at: new Date().toISOString(),
        })
        .eq("id", report_id);

      await logAuditEvent({
        actorId: caller.id,
        action: `admin.report.${validStatus}`,
        entityTable: "moderation_reports",
        entityId: report_id,
        details: { status: validStatus, resolution: cleanResolution },
      });

      return jsonResponse({ success: true, status: validStatus });
    }

    // 4. REVIEW SKILL VERIFICATION SUBMISSION
    if (action === "review_verification") {
      const { submission_id, status: verStatus, notes } = body;

      if (!isValidUUID(submission_id)) {
        return errorResponse("Valid submission_id is required", 400);
      }

      const validStatus = validateEnum(
        verStatus,
        ["in_review", "verified", "rejected"] as const
      );
      if (!validStatus) {
        return errorResponse("Invalid verification status", 400);
      }

      const cleanNotes = sanitizeMultiline(notes, 1000);
      if (validStatus === "rejected" && cleanNotes.length < 4) {
        return errorResponse("Please provide a short review note explaining why this submission was rejected", 400);
      }

      const nowIso = new Date().toISOString();
      const expiresAt =
        validStatus === "verified"
          ? new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString()
          : null;

      const updatePayload: Record<string, any> = {
        status: validStatus,
        reviewed_by: caller.id,
        review_notes: cleanNotes || null,
      };
      if (validStatus === "verified" || validStatus === "rejected") {
        updatePayload.reviewed_at = nowIso;
        updatePayload.expires_at = expiresAt;
      }

      const { data: updated, error: updErr } = await supabase
        .from("verification_submissions")
        .update(updatePayload)
        .eq("id", submission_id)
        .select("id, talent_id, answers, assessment:verification_assessments(title, skill_id, skill:catalog_skills(name))")
        .single();

      if (updErr || !updated) {
        return errorResponse(updErr?.message || "Verification submission not found", 404);
      }

      const ans = updated.answers && typeof updated.answers === "object" ? (updated.answers as any) : {};
      const isPortfolioProof = ans.proof_kind === "portfolio_proof";
      const assObj = updated.assessment as any;
      const skillName = ans.skill_name || assObj?.skill?.name || assObj?.title || "skill";

      if (validStatus === "verified" && assObj?.skill_id) {
        const { data: existingSkill } = await supabase
          .from("talent_skills")
          .select("skill_id")
          .eq("talent_id", updated.talent_id)
          .eq("skill_id", assObj.skill_id)
          .maybeSingle();

        if (!existingSkill) {
          await supabase.from("talent_skills").insert({
            talent_id: updated.talent_id,
            skill_id: assObj.skill_id,
            proficiency: "advanced",
          });
        }
      }

      await supabase.from("notification_inbox").insert({
        user_id: updated.talent_id,
        kind:
          validStatus === "verified"
            ? "verification_approved"
            : validStatus === "in_review"
            ? "verification_in_review"
            : "verification_rejected",
        title:
          validStatus === "verified"
            ? isPortfolioProof
              ? `Project-Proven Badge Approved: ${skillName}`
              : "Skill verification approved"
            : validStatus === "in_review"
            ? `Admin Reviewing Your Proof: ${skillName}`
            : isPortfolioProof
            ? `Skill Verification Needs Update: ${skillName}`
            : "Skill verification update",
        body:
          validStatus === "verified"
            ? isPortfolioProof
              ? `An administrator approved your resume & proof of work for ${skillName}. Your Project-Proven icon is now active on your profile and Skill Passport.`
              : `An administrator approved your ${assObj?.title || "skill"} verification.`
            : validStatus === "in_review"
            ? `A GAWA administrator is now processing your submitted resume and proof of work for ${skillName}.`
            : isPortfolioProof
            ? `Your verification submission for ${skillName} needs an update: ${cleanNotes}`
            : `Your ${assObj?.title || "skill"} verification was not approved. ${cleanNotes || "Please review and resubmit."}`,
      });

      await logAuditEvent({
        actorId: caller.id,
        action: `admin.verification.${validStatus}`,
        entityTable: "verification_submissions",
        entityId: submission_id,
        details: { status: validStatus, notes: cleanNotes, proof_kind: isPortfolioProof ? "portfolio_proof" : "assessment" },
      });

      return jsonResponse({ success: true, status: validStatus });
    }

    // 5. VERIFY OR REJECT BUSINESS ACCOUNT
    if (action === "verify_business") {
      const { verification_id, status: bizVerStatus, notes } = body;

      if (!isValidUUID(verification_id)) {
        return errorResponse("Valid verification_id is required", 400);
      }

      const validStatus = validateEnum(
        bizVerStatus,
        ["verified", "rejected"] as const
      );
      if (!validStatus) {
        return errorResponse("Invalid business verification status", 400);
      }

      const cleanNotes = sanitizeMultiline(notes, 1000);
      const nowIso = new Date().toISOString();

      const { data: updated, error: updErr } = await supabase
        .from("business_verifications")
        .update({
          status: validStatus,
          reviewed_by: caller.id,
          reviewed_at: nowIso,
          review_notes: cleanNotes || null,
          updated_at: nowIso,
        })
        .eq("id", verification_id)
        .select("id, business_id, business:business_profiles(owner_id, name)")
        .single();

      if (updErr || !updated) {
        return errorResponse(updErr?.message || "Business verification not found", 404);
      }

      const ownerId = (updated.business as any)?.owner_id;
      const bizName = (updated.business as any)?.name || "your business";
      if (ownerId) {
        await supabase.from("notification_inbox").insert({
          user_id: ownerId,
          kind: validStatus === "verified" ? "business_verified" : "business_verification_rejected",
          title:
            validStatus === "verified"
              ? "Business Verified!"
              : "Business Verification Needs Attention",
          body:
            validStatus === "verified"
              ? `${bizName} has been verified on GAWA. Your verified badge is now active.`
              : `Your verification submission for ${bizName} was not approved. ${cleanNotes || "Please review your documents and resubmit."}`,
        });
      }

      await logAuditEvent({
        actorId: caller.id,
        action: `admin.business_verification.${validStatus}`,
        entityTable: "business_verifications",
        entityId: verification_id,
        details: { status: validStatus, notes: cleanNotes },
      });

      return jsonResponse({ success: true, status: validStatus });
    }

    // 6. UPDATE PLATFORM SETTING
    if (action === "update_platform_setting") {
      const rawKey = typeof body.key === "string" ? body.key.trim() : "";
      if (!/^[a-z0-9_]{2,64}$/i.test(rawKey)) {
        return errorResponse("Invalid setting key (use 2-64 letters, numbers, or underscores)", 400);
      }

      if (body.value === undefined || body.value === null || body.value === "") {
        return errorResponse("Setting value is required", 400);
      }

      const description =
        typeof body.description === "string"
          ? sanitizeString(body.description, 240)
          : undefined;

      const nowIso = new Date().toISOString();
      const payload: Record<string, any> = {
        key: rawKey,
        value: body.value,
        updated_at: nowIso,
      };
      if (description !== undefined) {
        payload.description = description;
      }

      const { data: saved, error: saveErr } = await supabase
        .from("platform_settings")
        .upsert(payload, { onConflict: "key" })
        .select("key, value, description, updated_at")
        .single();

      if (saveErr || !saved) {
        return errorResponse(saveErr?.message || "Failed to save platform setting", 500);
      }

      await logAuditEvent({
        actorId: caller.id,
        action: "admin.platform_setting.update",
        entityTable: "platform_settings",
        entityId: rawKey,
        details: { key: rawKey, value: body.value },
      });

      return jsonResponse({ success: true, setting: saved });
    }

    return errorResponse("Unknown action", 400);
  } catch (err: any) {
    console.error("[POST /api/admin error]:", err);
    return errorResponse("Internal server error", 500);
  }
}
