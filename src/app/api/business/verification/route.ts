import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { requireBusiness } from "@/lib/server/auth";
import { createServerAdminClient } from "@/lib/supabase/server";
import {
  sanitizeString,
  validateEnum,
  jsonResponse,
  errorResponse,
} from "@/lib/server/security";
import { logAuditEvent } from "@/lib/server/audit";

const BUCKET = "gawa-verification-evidence";
const MAX_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB

const DOC_LABELS: Record<string, string> = {
  registration_cert: "DTI / SEC / CDA Registration Certificate",
  bir_2303: "BIR Certificate of Registration (Form 2303)",
  mayors_permit: "Mayor's / Business Permit or Barangay Clearance",
  rep_id: "Authorized Representative Government ID",
};

interface VerificationDoc {
  doc_type: string;
  label: string;
  file_name: string;
  storage_path: string;
  mime_type: string;
  size_bytes: number;
  uploaded_at: string;
  signed_url?: string | null;
}

function detectMimeFromBytes(buf: Buffer): string | null {
  if (buf.length < 4) return null;
  // PDF: %PDF-
  if (buf[0] === 0x25 && buf[1] === 0x50 && buf[2] === 0x44 && buf[3] === 0x46) {
    return "application/pdf";
  }
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) {
    return "image/jpeg";
  }
  // PNG: 89 50 4E 47
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) {
    return "image/png";
  }
  // WebP: RIFF....WEBP
  if (
    buf.length >= 12 &&
    buf.toString("ascii", 0, 4) === "RIFF" &&
    buf.toString("ascii", 8, 12) === "WEBP"
  ) {
    return "image/webp";
  }
  return null;
}

async function attachSignedUrls(
  supabase: ReturnType<typeof createServerAdminClient>,
  docs: VerificationDoc[]
): Promise<VerificationDoc[]> {
  return Promise.all(
    docs.map(async (d) => {
      if (!d.storage_path) return d;
      const { data } = await supabase.storage
        .from(BUCKET)
        .createSignedUrl(d.storage_path, 3600);
      return { ...d, signed_url: data?.signedUrl || null };
    })
  );
}

export async function GET(req: NextRequest) {
  try {
    const { caller, error: authErr } = await requireBusiness(req, "read");
    if (authErr || !caller || !caller.businessId) return authErr!;

    const supabase = createServerAdminClient();

    const [{ data: business }, { data: verification }] = await Promise.all([
      supabase
        .from("business_profiles")
        .select("id, name, industry, company_size, contact_name, contact_email, location, website_url")
        .eq("id", caller.businessId)
        .maybeSingle(),
      supabase
        .from("business_verifications")
        .select("*")
        .eq("business_id", caller.businessId)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
    ]);

    const rawDocs: VerificationDoc[] = Array.isArray(verification?.documents)
      ? (verification.documents as VerificationDoc[])
      : [];
    const docsWithUrls = await attachSignedUrls(supabase, rawDocs);

    return jsonResponse({
      business: business || null,
      verification: verification
        ? { ...verification, documents: docsWithUrls }
        : null,
    });
  } catch (err) {
    console.error("[GET /api/business/verification error]:", err);
    return errorResponse("Internal server error", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { caller, error: authErr } = await requireBusiness(req, "sensitive");
    if (authErr || !caller || !caller.businessId) return authErr!;

    const supabase = createServerAdminClient();
    const contentType = req.headers.get("content-type") || "";

    // Ensure a verification row exists for this business
    const { data: existing } = await supabase
      .from("business_verifications")
      .select("*")
      .eq("business_id", caller.businessId)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    // 1. Multipart file upload for a specific verification document slot
    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const rawDocType = String(formData.get("doc_type") || "").trim();

      const docType = validateEnum(
        rawDocType,
        ["registration_cert", "bir_2303", "mayors_permit", "rep_id"] as const
      );
      if (!docType) {
        return errorResponse("Invalid document category", 400);
      }

      if (!(file instanceof File)) {
        return errorResponse("Please select a file to upload", 400);
      }

      if (file.size <= 0 || file.size > MAX_SIZE_BYTES) {
        return errorResponse("File must be between 1 byte and 20 MB", 400);
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const detectedMime = detectMimeFromBytes(buffer);
      if (!detectedMime) {
        return errorResponse(
          "Unsupported file format. Upload a valid PDF, JPG, PNG, or WebP document.",
          400
        );
      }

      const ext =
        detectedMime === "application/pdf"
          ? "pdf"
          : detectedMime === "image/jpeg"
          ? "jpg"
          : detectedMime === "image/png"
          ? "png"
          : "webp";
      const safeBase = sanitizeString(file.name, 80).replace(/[^a-zA-Z0-9._-]/g, "_") || docType;
      const storagePath = `${caller.id}/${randomUUID()}-${docType}.${ext}`;

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(storagePath, buffer, {
          contentType: detectedMime,
          upsert: false,
        });

      if (uploadErr) {
        return errorResponse(`Upload failed: ${uploadErr.message}`, 500);
      }

      const prevDocs: VerificationDoc[] = Array.isArray(existing?.documents)
        ? (existing.documents as VerificationDoc[])
        : [];

      // Replace previous file for the same doc_type if one existed
      const oldForSlot = prevDocs.find((d) => d.doc_type === docType);
      if (oldForSlot?.storage_path) {
        await supabase.storage.from(BUCKET).remove([oldForSlot.storage_path]);
      }

      const newDoc: VerificationDoc = {
        doc_type: docType,
        label: DOC_LABELS[docType],
        file_name: safeBase,
        storage_path: storagePath,
        mime_type: detectedMime,
        size_bytes: file.size,
        uploaded_at: new Date().toISOString(),
      };

      const nextDocs = [
        ...prevDocs.filter((d) => d.doc_type !== docType),
        newDoc,
      ];
      const nextPaths = nextDocs.map((d) => d.storage_path);

      let savedRow: any = null;
      if (existing) {
        const { data, error: updErr } = await supabase
          .from("business_verifications")
          .update({
            documents: nextDocs,
            evidence_paths: nextPaths,
            status: existing.status === "rejected" ? "pending" : existing.status,
            updated_at: new Date().toISOString(),
          })
          .eq("id", existing.id)
          .select("*")
          .single();
        if (updErr) return errorResponse(updErr.message, 500);
        savedRow = data;
      } else {
        const { data, error: insErr } = await supabase
          .from("business_verifications")
          .insert({
            business_id: caller.businessId,
            status: "pending",
            documents: nextDocs,
            evidence_paths: nextPaths,
          })
          .select("*")
          .single();
        if (insErr) return errorResponse(insErr.message, 500);
        savedRow = data;
      }

      const docsWithUrls = await attachSignedUrls(supabase, nextDocs);
      return jsonResponse({
        success: true,
        verification: { ...savedRow, documents: docsWithUrls },
      });
    }

    // 2. JSON actions: save/submit metadata or remove document
    const body = await req.json();

    if (body.action === "remove_document") {
      const docType = sanitizeString(body.doc_type, 40);
      if (!existing) return errorResponse("No verification record found", 404);
      const prevDocs: VerificationDoc[] = Array.isArray(existing.documents)
        ? (existing.documents as VerificationDoc[])
        : [];
      const target = prevDocs.find((d) => d.doc_type === docType);
      if (target?.storage_path) {
        await supabase.storage.from(BUCKET).remove([target.storage_path]);
      }
      const nextDocs = prevDocs.filter((d) => d.doc_type !== docType);
      const { data: updated, error: updErr } = await supabase
        .from("business_verifications")
        .update({
          documents: nextDocs,
          evidence_paths: nextDocs.map((d) => d.storage_path),
          updated_at: new Date().toISOString(),
        })
        .eq("id", existing.id)
        .select("*")
        .single();
      if (updErr) return errorResponse(updErr.message, 500);

      const docsWithUrls = await attachSignedUrls(supabase, nextDocs);
      return jsonResponse({
        success: true,
        verification: { ...updated, documents: docsWithUrls },
      });
    }

    // Save business verification details & submit for admin review
    const businessType = validateEnum(
      body.business_type,
      [
        "sole_proprietorship",
        "micro_startup",
        "corporation",
        "partnership",
        "cooperative",
      ] as const,
      "sole_proprietorship"
    )!;
    const regNumber = sanitizeString(body.registration_number, 80);
    const tinNumber = sanitizeString(body.tin_number, 40);
    const officialEmail = sanitizeString(body.official_email, 120);
    const websiteUrl = sanitizeString(body.website_url, 200);

    if (businessType !== "micro_startup" && (!regNumber || regNumber.length < 3)) {
      return errorResponse(
        "Please enter your DTI, SEC, or CDA registration number (or choose Micro / Early-Stage Startup if not yet registered)",
        400
      );
    }

    const currentDocs: VerificationDoc[] = Array.isArray(existing?.documents)
      ? (existing.documents as VerificationDoc[])
      : [];

    if (body.action === "submit") {
      const uploadedTypes = new Set(currentDocs.map((d) => d.doc_type));
      if (!uploadedTypes.has("rep_id")) {
        return errorResponse(
          "Please upload your Authorized Representative Government ID before submitting.",
          400
        );
      }

      const hasAnyBusinessProof =
        uploadedTypes.has("registration_cert") ||
        uploadedTypes.has("mayors_permit") ||
        uploadedTypes.has("bir_2303");

      if (!hasAnyBusinessProof && !(businessType === "micro_startup" && websiteUrl.length >= 6)) {
        return errorResponse(
          "Please upload at least one business proof (DTI/SEC/CDA Certificate, Barangay/Mayor's Permit, or BIR 2303) — or for early-stage startups, provide your official website or business page link.",
          400
        );
      }
    }

    const payload = {
      business_id: caller.businessId,
      business_type: businessType,
      registration_number: regNumber,
      tin_number: tinNumber || null,
      official_email: officialEmail || null,
      website_url: websiteUrl || null,
      status: existing?.status === "verified" && body.action !== "submit" ? "verified" : "pending",
      review_notes: body.action === "submit" ? null : existing?.review_notes || null,
      updated_at: new Date().toISOString(),
    };

    let savedRow: any = null;
    if (existing) {
      const { data, error: updErr } = await supabase
        .from("business_verifications")
        .update(payload)
        .eq("id", existing.id)
        .select("*")
        .single();
      if (updErr) return errorResponse(updErr.message, 500);
      savedRow = data;
    } else {
      const { data, error: insErr } = await supabase
        .from("business_verifications")
        .insert({
          ...payload,
          documents: [],
          evidence_paths: [],
        })
        .select("*")
        .single();
      if (insErr) return errorResponse(insErr.message, 500);
      savedRow = data;
    }

    if (websiteUrl || officialEmail) {
      await supabase
        .from("business_profiles")
        .update({
          ...(websiteUrl ? { website_url: websiteUrl } : {}),
          ...(officialEmail ? { contact_email: officialEmail } : {}),
        })
        .eq("id", caller.businessId);
    }

    await logAuditEvent({
      actorId: caller.id,
      action: body.action === "submit" ? "business.verification_submit" : "business.verification_save",
      entityTable: "business_verifications",
      entityId: savedRow.id,
      details: {
        business_type: businessType,
        registration_number: regNumber,
        documents_count: currentDocs.length,
      },
    });

    const docsWithUrls = await attachSignedUrls(supabase, currentDocs);
    return jsonResponse({
      success: true,
      verification: { ...savedRow, documents: docsWithUrls },
    });
  } catch (err) {
    console.error("[POST /api/business/verification error]:", err);
    return errorResponse("Internal server error", 500);
  }
}
