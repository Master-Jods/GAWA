import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { requireRole } from "@/lib/server/auth";
import { createServerAdminClient } from "@/lib/supabase/server";
import {
  isValidUUID,
  sanitizeString,
  sanitizeMultiline,
  jsonResponse,
  errorResponse,
} from "@/lib/server/security";
import { logAuditEvent } from "@/lib/server/audit";

const PORTFOLIO_BUCKET = "gawa-portfolio";
const RESUME_BUCKET = "gawa-verification-evidence";
const MAX_FILE_SIZE = 20 * 1024 * 1024; // 20 MB (matches bucket limit)

function detectPortfolioMime(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return "application/pdf";
  }
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

function normalizeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return null;
    return parsed.href;
  } catch {
    return null;
  }
}

async function resolveSkillRecords(
  supabase: ReturnType<typeof createServerAdminClient>,
  rawNames: string[]
) {
  const cleaned = Array.from(
    new Set(rawNames.map((s) => sanitizeString(s, 60)).filter(Boolean))
  ).slice(0, 6);
  if (cleaned.length === 0) return [];

  const { data: catalog } = await supabase
    .from("catalog_skills")
    .select("id, name");
  const byLower = new Map<string, { id: string; name: string }>();
  for (const row of catalog || []) {
    byLower.set(String(row.name).toLowerCase(), row);
  }
  return cleaned
    .map((name) => byLower.get(name.toLowerCase()))
    .filter((x): x is { id: string; name: string } => Boolean(x));
}

async function createProofSubmissions({
  supabase,
  talentId,
  portfolioItem,
  skills,
  evidencePaths,
  assetNames,
  resumePath,
  resumeName,
  roleSummary,
  externalUrl,
}: {
  supabase: ReturnType<typeof createServerAdminClient>;
  talentId: string;
  portfolioItem: { id: string; title: string };
  skills: { id: string; name: string }[];
  evidencePaths: string[];
  assetNames: string[];
  resumePath: string | null;
  resumeName: string | null;
  roleSummary: string;
  externalUrl: string | null;
}) {
  const created: any[] = [];
  const skippedAlreadyPending: string[] = [];
  const nowIso = new Date().toISOString();

  for (const skill of skills) {
    // Check if this talent already has a pending proof/verification for this skill
    const { data: skillAssessments } = await supabase
      .from("verification_assessments")
      .select("id, title, is_active")
      .eq("skill_id", skill.id);

    let proofAssessment = (skillAssessments || []).find(
      (a: any) => !a.is_active && String(a.title).endsWith("Portfolio Proof")
    );

    if (!proofAssessment) {
      const { data: insertedAss, error: assErr } = await supabase
        .from("verification_assessments")
        .insert({
          skill_id: skill.id,
          title: `${skill.name} — Portfolio Proof`,
          description: `Admin-reviewed resume & proof of work demonstrating ${skill.name}.`,
          question_count: 1,
          duration_minutes: 10,
          passing_score: 100,
          is_active: false,
        })
        .select("id, title, is_active")
        .single();

      if (assErr || !insertedAss) {
        throw new Error(assErr?.message || `Failed to prepare verification queue for ${skill.name}`);
      }
      proofAssessment = insertedAss;
    }

    const { data: existingPending } = await supabase
      .from("verification_submissions")
      .select("id, status, answers")
      .eq("talent_id", talentId)
      .eq("assessment_id", proofAssessment.id)
      .in("status", ["submitted", "in_review"]);

    const hasSameItemPending = (existingPending || []).some(
      (s: any) => s.answers?.portfolio_item_id === portfolioItem.id
    );
    if (hasSameItemPending) {
      skippedAlreadyPending.push(skill.name);
      continue;
    }

    const { data: submission, error: subErr } = await supabase
      .from("verification_submissions")
      .insert({
        assessment_id: proofAssessment.id,
        talent_id: talentId,
        evidence_paths: evidencePaths,
        status: "submitted",
        score: null,
        submitted_at: nowIso,
        answers: {
          proof_kind: "portfolio_proof",
          skill_id: skill.id,
          skill_name: skill.name,
          portfolio_item_id: portfolioItem.id,
          portfolio_title: portfolioItem.title,
          role_summary: roleSummary,
          external_url: externalUrl,
          asset_names: assetNames,
          resume_path: resumePath,
          resume_name: resumeName,
          submitted_at: nowIso,
        },
      })
      .select("*")
      .single();

    if (subErr || !submission) {
      throw new Error(subErr?.message || `Failed to submit proof for ${skill.name}`);
    }

    created.push({ ...submission, skill_name: skill.name });

    await logAuditEvent({
      actorId: talentId,
      action: "portfolio.proof_submitted",
      entityTable: "verification_submissions",
      entityId: submission.id,
      details: {
        skill: skill.name,
        portfolio_item_id: portfolioItem.id,
        portfolio_title: portfolioItem.title,
        files_count: evidencePaths.length,
        has_resume: Boolean(resumePath),
        has_url: Boolean(externalUrl),
      },
    });
  }

  return { created, skippedAlreadyPending };
}

export async function POST(req: NextRequest) {
  try {
    const { caller, error: authErr } = await requireRole(req, "talent", "sensitive");
    if (authErr || !caller) return authErr!;

    const supabase = createServerAdminClient();
    const contentType = req.headers.get("content-type") || "";

    // -------------------------------------------------------------------------
    // 1. MULTIPART: Save/update portfolio work sample + upload proof file + optional submit
    // -------------------------------------------------------------------------
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const rawItemId = String(formData.get("portfolio_item_id") || "").trim();
      const title = sanitizeString(formData.get("title"), 120);
      const description = sanitizeMultiline(formData.get("description"), 2000);
      const rawExternalUrl = sanitizeString(formData.get("external_url"), 500);
      const submitForReview = String(formData.get("submit_for_review") || "false") === "true";
      const rawSkillsField = String(formData.get("skills") || "[]");
      const file = formData.get("file") || formData.get("proof_file");
      const resumeFile = formData.get("resume_file");

      let rawSkillNames: string[] = [];
      try {
        const parsed = JSON.parse(rawSkillsField);
        if (Array.isArray(parsed)) rawSkillNames = parsed.map(String);
      } catch {
        rawSkillNames = rawSkillsField.split(",").map((s) => s.trim()).filter(Boolean);
      }

      if (!title || title.length < 3) {
        return errorResponse("Project title must be at least 3 characters", 400);
      }

      if (rawExternalUrl && !normalizeHttpUrl(rawExternalUrl)) {
        return errorResponse("Project proof link must start with http:// or https://", 400);
      }
      const externalUrl = rawExternalUrl ? normalizeHttpUrl(rawExternalUrl) : null;

      // Validate proof file if present before mutating DB
      let uploadBuffer: Buffer | null = null;
      let detectedMime: string | null = null;
      let safeFileName = "";
      let fileSize = 0;

      if (file instanceof File && file.size > 0) {
        if (file.size > MAX_FILE_SIZE) {
          return errorResponse("Proof of work file must be 20 MB or smaller", 400);
        }
        uploadBuffer = Buffer.from(await file.arrayBuffer());
        detectedMime = detectPortfolioMime(uploadBuffer);
        if (!detectedMime) {
          return errorResponse(
            "Unsupported proof file format. Please upload a valid PDF, JPG, PNG, or WebP file.",
            400
          );
        }
        safeFileName =
          sanitizeString(file.name, 90).replace(/[^a-zA-Z0-9._-]/g, "_") || "proof";
        fileSize = file.size;
      }

      // Validate Resume / CV file if present
      let resumeBuffer: Buffer | null = null;
      let resumeMime: string | null = null;
      let safeResumeName: string | null = null;

      if (resumeFile instanceof File && resumeFile.size > 0) {
        if (resumeFile.size > MAX_FILE_SIZE) {
          return errorResponse("Resume file must be 20 MB or smaller", 400);
        }
        resumeBuffer = Buffer.from(await resumeFile.arrayBuffer());
        resumeMime = detectPortfolioMime(resumeBuffer);
        if (!resumeMime) {
          return errorResponse(
            "Unsupported Resume format. Please upload your Resume / CV as PDF, JPG, PNG, or WebP.",
            400
          );
        }
        safeResumeName =
          sanitizeString(resumeFile.name, 90).replace(/[^a-zA-Z0-9._-]/g, "_") || "resume.pdf";
      }

      const matchedSkills = await resolveSkillRecords(supabase, rawSkillNames);
      if (submitForReview && matchedSkills.length === 0) {
        return errorResponse(
          "Please select at least one skill that your Resume & Proof of Work demonstrate",
          400
        );
      }
      if (submitForReview && !resumeBuffer) {
        return errorResponse(
          "Please upload your Resume / CV (PDF or image) before submitting for verification",
          400
        );
      }
      if (submitForReview && (!description || description.length < 15)) {
        return errorResponse(
          "Please describe what you personally built or delivered (at least 15 characters)",
          400
        );
      }

      // Create or update portfolio_items
      let portfolioItem: any = null;
      if (rawItemId && isValidUUID(rawItemId)) {
        const { data: existingItem } = await supabase
          .from("portfolio_items")
          .select("id, talent_id, title, description, external_url")
          .eq("id", rawItemId)
          .eq("talent_id", caller.id)
          .maybeSingle();

        if (!existingItem) {
          return errorResponse("Portfolio item not found", 404);
        }

        const { data: updated, error: updErr } = await supabase
          .from("portfolio_items")
          .update({
            title,
            description: description || null,
            external_url: externalUrl,
          })
          .eq("id", existingItem.id)
          .eq("talent_id", caller.id)
          .select("id, title, description, external_url, created_at")
          .single();

        if (updErr || !updated) {
          return errorResponse(updErr?.message || "Failed to update work sample", 500);
        }
        portfolioItem = updated;
      } else {
        const { data: inserted, error: insErr } = await supabase
          .from("portfolio_items")
          .insert({
            talent_id: caller.id,
            title,
            description: description || null,
            external_url: externalUrl,
            is_public: true,
          })
          .select("id, title, description, external_url, created_at")
          .single();

        if (insErr || !inserted) {
          return errorResponse(insErr?.message || "Failed to save work sample", 500);
        }
        portfolioItem = inserted;
      }

      // Upload proof file to private bucket gawa-portfolio if provided
      if (uploadBuffer && detectedMime) {
        const storagePath = `${caller.id}/${randomUUID()}/${safeFileName}`;
        const { error: uploadErr } = await supabase.storage
          .from(PORTFOLIO_BUCKET)
          .upload(storagePath, uploadBuffer, {
            contentType: detectedMime,
            upsert: false,
          });

        if (uploadErr) {
          return errorResponse(`File upload failed: ${uploadErr.message}`, 500);
        }

        const { error: assetErr } = await supabase.from("portfolio_assets").insert({
          portfolio_item_id: portfolioItem.id,
          storage_path: storagePath,
          file_name: safeFileName,
          mime_type: detectedMime,
          size_bytes: fileSize,
        });

        if (assetErr) {
          return errorResponse(`Failed to record proof asset: ${assetErr.message}`, 500);
        }
      }

      // Sync portfolio_item_skills and ensure skills are in talent_skills
      if (matchedSkills.length > 0) {
        await supabase
          .from("portfolio_item_skills")
          .delete()
          .eq("portfolio_item_id", portfolioItem.id);

        await supabase.from("portfolio_item_skills").insert(
          matchedSkills.map((s) => ({
            portfolio_item_id: portfolioItem.id,
            skill_id: s.id,
          }))
        );

        const { data: existingTalentSkills } = await supabase
          .from("talent_skills")
          .select("skill_id")
          .eq("talent_id", caller.id);

        const ownedSkillIds = new Set(
          (existingTalentSkills || []).map((r: any) => r.skill_id)
        );
        const missingTalentSkills = matchedSkills
          .filter((s) => !ownedSkillIds.has(s.id))
          .map((s) => ({
            talent_id: caller.id,
            skill_id: s.id,
            proficiency: "intermediate",
          }));

        if (missingTalentSkills.length > 0) {
          await supabase.from("talent_skills").insert(missingTalentSkills);
        }
      }

      // Upload Resume / CV to private bucket gawa-verification-evidence if provided
      let uploadedResumePath: string | null = null;
      if (resumeBuffer && resumeMime && safeResumeName) {
        const resumeStoragePath = `${caller.id}/${randomUUID()}-resume-${safeResumeName}`;
        const { error: resUploadErr } = await supabase.storage
          .from(RESUME_BUCKET)
          .upload(resumeStoragePath, resumeBuffer, {
            contentType: resumeMime,
            upsert: false,
          });
        if (resUploadErr) {
          return errorResponse(`Resume upload failed: ${resUploadErr.message}`, 500);
        }
        uploadedResumePath = resumeStoragePath;
      }

      // Load all assets on this portfolio item to verify proof presence
      const { data: itemAssets } = await supabase
        .from("portfolio_assets")
        .select("id, storage_path, file_name, mime_type, size_bytes")
        .eq("portfolio_item_id", portfolioItem.id)
        .order("created_at", { ascending: false });

      const evidencePaths = (itemAssets || []).map((a: any) => a.storage_path);
      const assetNames = (itemAssets || []).map((a: any) => a.file_name);

      if (submitForReview) {
        if (evidencePaths.length === 0 && !externalUrl) {
          return errorResponse(
            "Please upload a Proof of Work file (screenshot/PDF) or provide a valid project link before submitting",
            400
          );
        }

        const { created, skippedAlreadyPending } = await createProofSubmissions({
          supabase,
          talentId: caller.id,
          portfolioItem,
          skills: matchedSkills,
          evidencePaths,
          assetNames,
          resumePath: uploadedResumePath,
          resumeName: safeResumeName,
          roleSummary: description,
          externalUrl,
        });

        if (created.length === 0 && skippedAlreadyPending.length > 0) {
          return errorResponse(
            `Proof review is already pending for: ${skippedAlreadyPending.join(", ")}`,
            409
          );
        }

        return jsonResponse(
          {
            success: true,
            portfolio_item: portfolioItem,
            submissions: created,
            skipped_pending: skippedAlreadyPending,
          },
          201
        );
      }

      return jsonResponse({
        success: true,
        portfolio_item: portfolioItem,
        submissions: [],
      }, 201);
    }

    // -------------------------------------------------------------------------
    // 2. JSON: Submit an existing portfolio item for proof review or delete an asset
    // -------------------------------------------------------------------------
    const body = await req.json();

    if (body.action === "submit_existing") {
      const { portfolio_item_id, skills = [] } = body;
      if (!isValidUUID(portfolio_item_id)) {
        return errorResponse("Valid portfolio_item_id is required", 400);
      }

      const { data: item, error: itemErr } = await supabase
        .from("portfolio_items")
        .select("id, talent_id, title, description, external_url")
        .eq("id", portfolio_item_id)
        .eq("talent_id", caller.id)
        .single();

      if (itemErr || !item) {
        return errorResponse("Portfolio work sample not found", 404);
      }

      const roleSummary = sanitizeMultiline(
        body.role_summary || item.description,
        2000
      );
      if (!roleSummary || roleSummary.length < 15) {
        return errorResponse(
          "Please include at least 15 characters explaining your work on this project before submitting",
          400
        );
      }

      const rawSkillList = Array.isArray(skills) ? skills.map(String) : [];
      let matchedSkills = await resolveSkillRecords(supabase, rawSkillList);

      if (matchedSkills.length === 0) {
        // Fallback to skills already tagged on this portfolio item
        const { data: tagged } = await supabase
          .from("portfolio_item_skills")
          .select("skill:catalog_skills(id, name)")
          .eq("portfolio_item_id", item.id);
        matchedSkills = (tagged || [])
          .map((t: any) => t.skill)
          .filter(Boolean);
      }

      if (matchedSkills.length === 0) {
        return errorResponse("Select at least one skill to verify with this project", 400);
      }

      const { data: itemAssets } = await supabase
        .from("portfolio_assets")
        .select("storage_path, file_name")
        .eq("portfolio_item_id", item.id);

      const evidencePaths = (itemAssets || []).map((a: any) => a.storage_path);
      const assetNames = (itemAssets || []).map((a: any) => a.file_name);
      const externalUrl = item.external_url ? normalizeHttpUrl(item.external_url) : null;

      if (evidencePaths.length === 0 && !externalUrl) {
        return errorResponse(
          "Attach a proof file or add a valid project link before submitting for admin review",
          400
        );
      }

      const { created, skippedAlreadyPending } = await createProofSubmissions({
        supabase,
        talentId: caller.id,
        portfolioItem: item,
        skills: matchedSkills,
        evidencePaths,
        assetNames,
        resumePath: null,
        resumeName: null,
        roleSummary,
        externalUrl,
      });

      if (created.length === 0 && skippedAlreadyPending.length > 0) {
        return errorResponse(
          `Proof review is already pending for: ${skippedAlreadyPending.join(", ")}`,
          409
        );
      }

      return jsonResponse({
        success: true,
        submissions: created,
        skipped_pending: skippedAlreadyPending,
      }, 201);
    }

    return errorResponse("Unknown action", 400);
  } catch (err: any) {
    console.error("[POST /api/portfolio/proof error]:", err);
    return errorResponse(err?.message || "Internal server error", 500);
  }
}
