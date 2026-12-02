import { NextRequest } from "next/server";
import { requireAuth, requireAdmin } from "@/lib/server/auth";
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

const ALLOWED_CATEGORIES = [
  "Business Verification",
  "Project & Hiring",
  "Payments & Billing",
  "Account & Security",
  "Technical Issue",
  "Other",
] as const;

export async function GET(req: NextRequest) {
  try {
    const { caller, error: authErr } = await requireAuth(req, "read");
    if (authErr || !caller) return authErr!;

    const supabase = createServerAdminClient();
    const isAdmin = caller.roles.includes("admin");
    const scope = new URL(req.url).searchParams.get("scope");

    if (isAdmin && scope === "admin") {
      const [{ data: tickets, error }, { data: profiles }] = await Promise.all([
        supabase
          .from("support_tickets")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(100),
        supabase.from("account_profiles").select("id, display_name"),
      ]);

      if (error) return errorResponse(error.message, 500);

      const profileMap = new Map<string, string>();
      for (const p of profiles || []) {
        profileMap.set(p.id, p.display_name);
      }

      const enriched = (tickets || []).map((t) => ({
        ...t,
        submitter_name: profileMap.get(t.user_id) || "GAWA Member",
      }));

      return jsonResponse({ tickets: enriched });
    }

    const { data: tickets, error } = await supabase
      .from("support_tickets")
      .select("*")
      .eq("user_id", caller.id)
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) return errorResponse(error.message, 500);

    return jsonResponse({ tickets: tickets || [] });
  } catch (err) {
    console.error("[GET /api/support error]:", err);
    return errorResponse("Internal server error", 500);
  }
}

export async function POST(req: NextRequest) {
  try {
    const { caller, error: authErr } = await requireAuth(req, "write");
    if (authErr || !caller) return authErr!;

    const body = await req.json();
    const category =
      validateEnum(body.category, ALLOWED_CATEGORIES) || "Other";
    const priority =
      validateEnum(body.priority, ["low", "normal", "high", "urgent"] as const) ||
      "normal";
    const subject = sanitizeString(body.subject, 140);
    const description = sanitizeMultiline(body.description, 3000);

    if (!subject || subject.length < 5) {
      return errorResponse("Please enter a subject (at least 5 characters)", 400);
    }
    if (!description || description.length < 15) {
      return errorResponse(
        "Please describe your issue in at least 15 characters so our team can help",
        400
      );
    }

    const activeRole = caller.roles.includes("admin")
      ? "admin"
      : caller.roles.includes("business")
      ? "business"
      : "talent";

    const supabase = createServerAdminClient();
    const { data: ticket, error } = await supabase
      .from("support_tickets")
      .insert({
        user_id: caller.id,
        user_role: activeRole,
        category,
        subject,
        description,
        priority,
        status: "open",
      })
      .select("*")
      .single();

    if (error || !ticket) {
      return errorResponse(error?.message || "Failed to submit support ticket", 500);
    }

    await logAuditEvent({
      actorId: caller.id,
      action: "support.ticket_create",
      entityTable: "support_tickets",
      entityId: ticket.id,
      details: { category, priority, subject },
    });

    return jsonResponse({ success: true, ticket }, 201);
  } catch (err) {
    console.error("[POST /api/support error]:", err);
    return errorResponse("Internal server error", 500);
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const { caller, error: authErr } = await requireAdmin(req, "sensitive");
    if (authErr || !caller) return authErr!;

    const body = await req.json();
    const { ticket_id, status, admin_reply } = body;

    if (!isValidUUID(ticket_id)) {
      return errorResponse("Valid ticket_id is required", 400);
    }

    const validStatus = validateEnum(
      status,
      ["open", "in_progress", "resolved", "closed"] as const
    );
    if (!validStatus) {
      return errorResponse("Invalid ticket status", 400);
    }

    const cleanReply = sanitizeMultiline(admin_reply, 2000);
    const nowIso = new Date().toISOString();

    const supabase = createServerAdminClient();
    const { data: updated, error } = await supabase
      .from("support_tickets")
      .update({
        status: validStatus,
        admin_reply: cleanReply || null,
        resolved_by: validStatus === "resolved" || validStatus === "closed" ? caller.id : null,
        resolved_at: validStatus === "resolved" || validStatus === "closed" ? nowIso : null,
        updated_at: nowIso,
      })
      .eq("id", ticket_id)
      .select("*")
      .single();

    if (error || !updated) {
      return errorResponse(error?.message || "Support ticket not found", 404);
    }

    await supabase.from("notification_inbox").insert({
      user_id: updated.user_id,
      kind: "support_update",
      title: `Support Ticket Update: ${updated.subject}`,
      body:
        cleanReply ||
        `Your support ticket status is now "${validStatus.replace("_", " ")}".`,
    });

    await logAuditEvent({
      actorId: caller.id,
      action: `admin.support_ticket.${validStatus}`,
      entityTable: "support_tickets",
      entityId: ticket_id,
      details: { status: validStatus },
    });

    return jsonResponse({ success: true, ticket: updated });
  } catch (err) {
    console.error("[PATCH /api/support error]:", err);
    return errorResponse("Internal server error", 500);
  }
}
