"use client";

import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  ChevronRight,
  FileCheck2,
  FileText,
  Fingerprint,
  History,
  Inbox,
  LayoutDashboard,
  Menu,
  MessageSquare,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  X,
} from "lucide-react";
import {
  demoBusinesses,
  demoSkills,
  demoTickets,
  type BusinessReview,
  type EvidenceFile,
  type ReviewEvent,
  type ReviewStatus,
  type SkillReview,
  type Ticket,
} from "./demo-data";
import "./admin.css";
import { GAWA_SPRING, LivePulseDot, PageTransition } from "@/components/motion";

export const reviewPages = [
  "Platform Overview",
  "Skill Verifications",
  "Business Verifications",
  "Support Tickets",
  "Review History",
] as const;
export type ReviewPage = (typeof reviewPages)[number];
const icons = [LayoutDashboard, ShieldCheck, Building2, MessageSquare, History];
const copy: Record<ReviewPage, { title: string; text: string; label: string }> = {
  "Platform Overview": {
    title: "Good work starts with trust.",
    text: "A clear view of the people, proof, and conversations that need your attention.",
    label: "THE GAWA REVIEW DESK",
  },
  "Skill Verifications": {
    title: "Skills backed by proof.",
    text: "Review completed assessments before a verified skill becomes part of a talent’s passport.",
    label: "TALENT · SKILL REVIEW",
  },
  "Business Verifications": {
    title: "Real businesses. Trusted opportunities.",
    text: "Inspect submitted documents and review the business behind each application.",
    label: "BUSINESS · DOCUMENT REVIEW",
  },
  "Support Tickets": {
    title: "Every request has a person behind it.",
    text: "One support desk for talent and business accounts. Pick up a conversation and help it move forward.",
    label: "TALENT + BUSINESS · SUPPORT",
  },
  "Review History": {
    title: "A record of every decision.",
    text: "Follow the review decisions and support actions made during this demo session.",
    label: "REVIEW DESK · ACTIVITY",
  },
};
function Badge({ children }: { children: string }) {
  return (
    <span className={`ad-badge ad-status-${children.toLowerCase().replaceAll(" ", "-")}`}>
      {children}
    </span>
  );
}
function Initials({ value }: { value: string }) {
  return <span className="ad-avatar">{value}</span>;
}
function Empty({ children }: { children: ReactNode }) {
  return (
    <div className="ad-empty">
      <Inbox size={32} />
      <h3>Nothing here for now.</h3>
      <p>{children}</p>
    </div>
  );
}
function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);
  return (
    <dialog
      ref={ref}
      className="ad-dialog"
      aria-labelledby={titleId}
      onCancel={onClose}
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          const bounds = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < bounds.left ||
            e.clientX > bounds.right ||
            e.clientY < bounds.top ||
            e.clientY > bounds.bottom
          )
            onClose();
        }
      }}
    >
      <header className="ad-dialog-head">
        <div>
          <span className="ad-eyebrow">GAWA REVIEW DESK</span>
          <h2 id={titleId}>{title}</h2>
        </div>
        <button className="ad-icon" onClick={onClose} aria-label="Close review">
          <X size={20} />
        </button>
      </header>
      {children}
    </dialog>
  );
}
function DocumentPreview({ file, isLive }: { file: EvidenceFile; isLive?: boolean }) {
  return (
    <div className="ad-document">
      <span className="ad-eyebrow">
        {isLive ? "UPLOADED DOCUMENT · LIVE STORAGE" : "SAMPLE DOCUMENT · UI PREVIEW"}
      </span>
      <FileCheck2 size={36} />
      <h3>{file.kind}</h3>
      {file.fields.map(([label, value]) => (
        <div key={label}>
          <small>{label}</small>
          <p>{value}</p>
        </div>
      ))}
      {file.url && (
        <div style={{ marginTop: 12 }}>
          <a
            href={file.url}
            target="_blank"
            rel="noreferrer"
            className="ad-btn ad-btn-primary"
            style={{ display: "inline-flex", alignItems: "center", gap: 6, textDecoration: "none" }}
          >
            <FileText size={15} /> Open uploaded file
          </a>
        </div>
      )}
      <footer>
        {isLive
          ? "Signed storage URL expires after 1 hour. Verify document authenticity before approving."
          : "This is illustrative document content. No real identity documents are included."}
      </footer>
    </div>
  );
}

export interface LiveReviewDeskProps {
  verifications: any[];
  businessVerifications: any[];
  supportTickets: any[];
  auditEvents: any[];
  onReviewSkill: (
    id: string,
    status: "verified" | "rejected" | "in_review",
    notes?: string
  ) => Promise<{ success: boolean; error?: string }>;
  onReviewBusiness: (
    id: string,
    status: "verified" | "rejected",
    notes?: string
  ) => Promise<{ success: boolean; error?: string }>;
  onUpdateTicket: (
    id: string,
    status: "open" | "in_progress" | "resolved" | "closed",
    reply?: string
  ) => Promise<{ success: boolean; error?: string }>;
  onRefresh: () => Promise<void>;
}

function initialsFrom(name: string): string {
  const parts = (name || "GW").trim().split(/\s+/);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function formatDateTime(iso?: string | null): string {
  if (!iso) return "Recently";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "Recently";
  return d.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function mapLiveSkills(rows: any[]): SkillReview[] {
  return (rows || []).map((v) => {
    const statusMap: Record<string, ReviewStatus> = {
      verified: "Approved",
      rejected: "Rejected",
      submitted: "Pending",
      in_review: "Pending",
    };
    const score = typeof v.score === "number" ? Math.round(v.score) : 0;
    return {
      id: v.id,
      name: v.talentName || "GAWA Talent",
      initials: initialsFrom(v.talentName || "GT"),
      skill: v.skillName || v.assessmentTitle || "Skill Verification",
      category: v.assessmentTitle || "Verification",
      submitted: formatDateTime(v.submittedAt),
      score,
      correct: score,
      total: 100,
      duration: v.externalUrl ? "Portfolio + Proof" : "Submission",
      status: statusMap[v.status] || "Pending",
      note: v.reviewNotes || undefined,
      sections: [
        { label: "Overall submission score", score: score || 100 },
      ],
      answers: [
        ...(v.portfolioTitle
          ? [
              {
                question: "Portfolio / Proof Title",
                answer: v.portfolioTitle,
                expected: v.roleSummary || "Submitted portfolio work",
                correct: true,
              },
            ]
          : []),
        ...(v.externalUrl
          ? [
              {
                question: "External Proof Link",
                answer: v.externalUrl,
                expected: "Verifiable live URL or repository",
                correct: true,
              },
            ]
          : []),
      ],
    };
  });
}

function mapLiveBusinesses(rows: any[]): BusinessReview[] {
  return (rows || []).map((b) => {
    const statusMap: Record<string, ReviewStatus> = {
      verified: "Approved",
      rejected: "Rejected",
      pending: "Pending",
    };
    const docs: EvidenceFile[] = Array.isArray(b.documents)
      ? b.documents.map((d: any) => ({
          name: d.file_name || d.doc_type || "document",
          kind: d.label || String(d.doc_type || "Document").replace(/_/g, " "),
          size: d.size_bytes ? `${Math.max(1, Math.round(d.size_bytes / 1024))} KB` : "File",
          url: d.signed_url || undefined,
          fields: [
            ["Document type", String(d.doc_type || "—").replace(/_/g, " ")],
            ["File name", d.file_name || "—"],
            ["Uploaded", formatDateTime(d.uploaded_at)],
            ["Registration #", b.registration_number || "Not provided"],
            ["TIN", b.tin_number || "Not provided"],
          ],
        }))
      : [];
    return {
      id: b.id,
      name: b.businessName || "Business Account",
      initials: initialsFrom(b.businessName || "BA"),
      owner: b.official_email || "Business Owner",
      type: String(b.business_type || "Business").replace(/_/g, " "),
      submitted: formatDateTime(b.created_at),
      status: statusMap[b.status] || "Pending",
      note: b.review_notes || undefined,
      address: b.website_url || "No website provided",
      email: b.official_email || "No official email",
      files:
        docs.length > 0
          ? docs
          : [
              {
                name: "submission-summary.txt",
                kind: "Business Registration Details",
                size: "Summary",
                fields: [
                  ["Business name", b.businessName || "—"],
                  ["Registration #", b.registration_number || "Not provided"],
                  ["TIN", b.tin_number || "Not provided"],
                  ["Official email", b.official_email || "Not provided"],
                ],
              },
            ],
    };
  });
}

function mapLiveTickets(rows: any[]): Ticket[] {
  return (rows || []).map((t) => {
    const statusMap: Record<string, Ticket["status"]> = {
      open: "Open",
      in_progress: "In progress",
      resolved: "Resolved",
      closed: "Resolved",
    };
    const messages: Ticket["messages"] = [
      { author: t.submitter_name || "GAWA Member", body: t.description || "" },
    ];
    if (t.admin_reply) {
      messages.push({ author: "GAWA Support", body: t.admin_reply });
    }
    return {
      id: t.id,
      name: t.submitter_name || "GAWA Member",
      initials: initialsFrom(t.submitter_name || "GM"),
      role: t.user_role === "business" ? "Business" : "Talent",
      subject: t.subject || "Support request",
      category: t.category || "Other",
      priority: t.priority === "high" || t.priority === "urgent" ? "High" : "Normal",
      status: statusMap[t.status] || "Open",
      assigned: t.status !== "open",
      messages,
    };
  });
}

function mapLiveEvents(rows: any[]): ReviewEvent[] {
  return (rows || []).map((ev) => ({
    id: ev.id,
    subject: `${ev.actorName || "Admin"} · ${ev.entityTable || "platform"}`,
    action: String(ev.action || "activity").replace(/\./g, " · "),
    detail:
      ev.details && typeof ev.details === "object"
        ? Object.entries(ev.details)
            .map(([k, v]) => `${k}: ${String(v)}`)
            .join(" · ")
        : "Recorded in audit log",
    time: formatDateTime(ev.createdAt),
  }));
}

export function AdminConsole({
  page,
  onNavigate,
  live,
}: {
  page: ReviewPage;
  onNavigate: (page: ReviewPage) => void;
  live?: LiveReviewDeskProps;
}) {
  const isLive = Boolean(live);
  const [skills, setSkills] = useState<SkillReview[]>(() =>
    live ? mapLiveSkills(live.verifications) : demoSkills
  );
  const [businesses, setBusinesses] = useState<BusinessReview[]>(() =>
    live ? mapLiveBusinesses(live.businessVerifications) : demoBusinesses
  );
  const [tickets, setTickets] = useState<Ticket[]>(() =>
    live ? mapLiveTickets(live.supportTickets) : demoTickets
  );
  const [events, setEvents] = useState<ReviewEvent[]>(() =>
    live ? mapLiveEvents(live.auditEvents) : []
  );

  useEffect(() => {
    if (!live) return;
    setSkills(mapLiveSkills(live.verifications));
    setBusinesses(mapLiveBusinesses(live.businessVerifications));
    setTickets(mapLiveTickets(live.supportTickets));
    setEvents(mapLiveEvents(live.auditEvents));
  }, [live?.verifications, live?.businessVerifications, live?.supportTickets, live?.auditEvents]);
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("All statuses");
  const [audience, setAudience] = useState("All accounts");
  const [selection, setSelection] = useState<{
    kind: "skill" | "business" | "ticket";
    id: string;
  } | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [error, setError] = useState("");
  const [selectedFile, setSelectedFile] = useState(0);
  const [reply, setReply] = useState("");
  const [internal, setInternal] = useState(false);
  const [notice, setNotice] = useState("");
  useEffect(() => {
    setQuery("");
    setStatus("All statuses");
    setAudience("All accounts");
  }, [page]);
  useEffect(() => {
    if (!notice) return;
    const id = setTimeout(() => setNotice(""), 4500);
    return () => clearTimeout(id);
  }, [notice]);
  const pendingSkills = skills.filter((s) => s.status === "Pending");
  const pendingBusinesses = businesses.filter((b) => b.status === "Pending");
  const openTickets = tickets.filter((t) => t.status !== "Resolved");
  const record = (subject: string, action: string, detail: string) =>
    setEvents((prev) => [
      {
        id: crypto.randomUUID(),
        subject,
        action,
        detail,
        time: new Date().toLocaleTimeString("en-PH", { hour: "2-digit", minute: "2-digit" }),
      },
      ...prev,
    ]);
  const open = (kind: "skill" | "business" | "ticket", id: string) => {
    setSelection({ kind, id });
    setReviewNote("");
    setReply("");
    setInternal(false);
    setError("");
    setSelectedFile(0);
  };
  const skill = selection?.kind === "skill" ? skills.find((s) => s.id === selection.id) : undefined;
  const business =
    selection?.kind === "business" ? businesses.find((b) => b.id === selection.id) : undefined;
  const ticket =
    selection?.kind === "ticket" ? tickets.find((t) => t.id === selection.id) : undefined;
  const matches = (values: string[], state: string) =>
    (!query.trim() || values.join(" ").toLowerCase().includes(query.trim().toLowerCase())) &&
    (status === "All statuses" || state === status);
  const filteredSkills = skills.filter((s) =>
    matches([s.name, s.id, s.skill, s.category], s.status),
  );
  const filteredBusinesses = businesses.filter((b) =>
    matches([b.name, b.id, b.owner, b.type], b.status),
  );
  const filteredTickets = tickets.filter(
    (t) =>
      matches([t.name, t.subject, t.id, t.category, t.priority], t.status) &&
      (audience === "All accounts" || t.role === audience),
  );
  const filteredEvents = useMemo(
    () =>
      events.filter((e) =>
        `${e.subject} ${e.action} ${e.detail}`.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [events, query],
  );
  const decide = async (next: ReviewStatus) => {
    const item = skill || business;
    if (!item || item.status !== "Pending") return;
    if (next !== "Approved" && !reviewNote.trim()) {
      setError("Add a reason so the applicant knows what to improve.");
      return;
    }
    const note = reviewNote.trim() || "Evidence reviewed and approved.";
    if (live) {
      const apiStatus = next === "Approved" ? "verified" : "rejected";
      const res = skill
        ? await live.onReviewSkill(skill.id, apiStatus, note)
        : await live.onReviewBusiness(item.id, apiStatus, note);
      if (!res.success) {
        setError(res.error || "Failed to save review decision.");
        return;
      }
      setSelection(null);
      setNotice(`${next} and saved to the live database.`);
      await live.onRefresh();
      return;
    }
    if (skill)
      setSkills((prev) => prev.map((s) => (s.id === skill.id ? { ...s, status: next, note } : s)));
    else
      setBusinesses((prev) =>
        prev.map((b) => (b.id === item.id ? { ...b, status: next, note } : b)),
      );
    record(`${item.id} · ${item.name}`, next, note);
    setSelection(null);
    setNotice(`${next} in this demo. No live records were changed.`);
  };
  const updateTicket = async (patch: Partial<Ticket>, action: string) => {
    if (!ticket) return;
    if (live) {
      const nextStatus =
        patch.status === "Resolved"
          ? "resolved"
          : patch.status === "In progress"
          ? "in_progress"
          : "open";
      const res = await live.onUpdateTicket(ticket.id, nextStatus, reply.trim() || undefined);
      if (!res.success) {
        setNotice(res.error || "Failed to update ticket.");
        return;
      }
      setNotice(`${action} · saved to database`);
      await live.onRefresh();
      return;
    }
    setTickets((prev) => prev.map((t) => (t.id === ticket.id ? { ...t, ...patch } : t)));
    record(ticket.id, action, ticket.subject);
    setNotice(`${action} · demo only`);
  };
  const sendReply = async () => {
    if (!ticket || !reply.trim()) return;
    const body = reply.trim();
    if (live) {
      const nextStatus = ticket.status === "Resolved" ? "resolved" : "in_progress";
      const res = await live.onUpdateTicket(ticket.id, nextStatus, body);
      if (!res.success) {
        setNotice(res.error || "Failed to send reply.");
        return;
      }
      setReply("");
      setNotice("Reply sent and saved to the live database.");
      await live.onRefresh();
      return;
    }
    setTickets((prev) =>
      prev.map((t) =>
        t.id === ticket.id
          ? {
              ...t,
              messages: [...t.messages, { author: "You · Support", body, internal }],
              status: internal ? t.status : "In progress",
              assigned: true,
            }
          : t,
      ),
    );
    record(
      ticket.id,
      internal ? "Internal note added" : "Reply drafted",
      internal ? "Private team note" : "Sample reply added to the demo conversation",
    );
    setReply("");
    setNotice(
      internal
        ? "Internal note saved in demo."
        : "Demo reply added. Nothing was sent to a real user.",
    );
  };
  const header = copy[page];
  return (
    <main className="ad-workspace">
      <div className="ad-demo-strip">
        <span>
          <Sparkles size={15} />{" "}
          {isLive ? "Live Review Desk · connected to database" : "Interface preview · sample data"}
        </span>
        <span>
          {isLive
            ? "Decisions update live records, notifications, and audit logs."
            : "Actions stay in this session. No live updates."}
        </span>
      </div>
      <header className="ad-page-heading">
        <div>
          <p className="ad-eyebrow">{header.label}</p>
          <h1>{header.title}</h1>
          <p>{header.text}</p>
        </div>
        <div className="ad-stamp">
          <Fingerprint size={34} />
          <span>
            THE TRUST LAYER
            <br />
            <b>of good work.</b>
          </span>
        </div>
      </header>
      {page === "Platform Overview" ? (
        <>
          <div className="ad-stats">
            {[
              {
                label: "Skill reviews",
                value: pendingSkills.length,
                sub: "Assessment results awaiting a decision",
                icon: ShieldCheck,
                target: "Skill Verifications",
              },
              {
                label: "Business reviews",
                value: pendingBusinesses.length,
                sub: "Applications with documents to inspect",
                icon: Building2,
                target: "Business Verifications",
              },
              {
                label: "Active support tickets",
                value: openTickets.length,
                sub: `${openTickets.filter((t) => t.priority === "High").length} high-priority requests`,
                icon: MessageSquare,
                target: "Support Tickets",
              },
              {
                label: "Decisions this session",
                value: events.filter((e) =>
                  ["Approved", "Rejected", "Changes requested"].includes(e.action),
                ).length,
                sub: "A traceable record of your review work",
                icon: CheckCircle2,
                target: "Review History",
              },
            ].map(({ label, value, sub, icon: Icon, target }) => (
              <button
                key={label}
                className="ad-stat"
                onClick={() => onNavigate(target as ReviewPage)}
              >
                <div>
                  <span>{label}</span>
                  <Icon size={20} />
                </div>
                <strong>{String(value).padStart(2, "0")}</strong>
                <p>{sub}</p>
                <ArrowRight className="ad-stat-arrow" size={18} />
              </button>
            ))}
          </div>
          <section className="ad-process">
            <div>
              <span className="ad-eyebrow">THE PROOF PATH</span>
              <h2>Submitted. Reviewed. Trusted.</h2>
              <p>
                Exam scores and uploaded files are the start of a review, not an automatic approval.
              </p>
            </div>
            <ol>
              <li>
                <span>01</span>
                <b>Evidence arrives</b>
                <small>Assessment or documents</small>
              </li>
              <li>
                <span>02</span>
                <b>You review</b>
                <small>Inspect, clarify, decide</small>
              </li>
              <li>
                <span>03</span>
                <b>Trust is earned</b>
                <small>Approved skill or business</small>
              </li>
            </ol>
          </section>
          <div className="ad-overview-grid">
            <section className="ad-panel">
              <div className="ad-section-head">
                <div>
                  <h2>Next on the review desk</h2>
                  <p>Pending talent and business submissions</p>
                </div>
                <span className="ad-count">
                  {pendingSkills.length + pendingBusinesses.length} awaiting
                </span>
              </div>
              {pendingSkills.map((s) => (
                <button className="ad-queue-row" key={s.id} onClick={() => open("skill", s.id)}>
                  <Initials value={s.initials} />
                  <span>
                    <b>{s.name}</b>
                    <small>
                      {s.skill} · {s.id}
                    </small>
                  </span>
                  <Badge>Skill review</Badge>
                  <ChevronRight size={18} />
                </button>
              ))}
              {pendingBusinesses.map((b) => (
                <button className="ad-queue-row" key={b.id} onClick={() => open("business", b.id)}>
                  <Initials value={b.initials} />
                  <span>
                    <b>{b.name}</b>
                    <small>
                      {b.files.length} documents · {b.id}
                    </small>
                  </span>
                  <Badge>Business review</Badge>
                  <ChevronRight size={18} />
                </button>
              ))}
              {!pendingSkills.length && !pendingBusinesses.length && (
                <Empty>All sample submissions have a review decision.</Empty>
              )}
            </section>
            <section className="ad-panel">
              <div className="ad-section-head">
                <div>
                  <h2>People who need a hand</h2>
                  <p>Open conversations across both workspaces</p>
                </div>
                <MessageSquare size={21} />
              </div>
              {openTickets.slice(0, 3).map((t) => (
                <button className="ad-support-card" key={t.id} onClick={() => open("ticket", t.id)}>
                  <div>
                    <Badge>{t.role}</Badge>
                    <Badge>{t.priority}</Badge>
                  </div>
                  <b>{t.subject}</b>
                  <small>
                    {t.name} · {t.id}
                  </small>
                </button>
              ))}
              {!openTickets.length && <Empty>No active sample tickets.</Empty>}
              <button className="ad-text-button" onClick={() => onNavigate("Support Tickets")}>
                Open support inbox <ArrowRight size={16} />
              </button>
            </section>
          </div>
        </>
      ) : (
        <>
          <div className="ad-toolbar">
            <label className="ad-search">
              <Search size={18} />
              <input
                aria-label={`Search ${page.toLowerCase()}`}
                placeholder={
                  page === "Support Tickets"
                    ? "Search tickets, people, or subjects…"
                    : "Search name, reference, or keyword…"
                }
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </label>
            {page !== "Review History" && (
              <select
                aria-label="Filter status"
                value={status}
                onChange={(e) => setStatus(e.target.value)}
              >
                {[
                  "All statuses",
                  ...(page === "Support Tickets"
                    ? ["Open", "In progress", "Resolved"]
                    : ["Pending", "Approved", "Changes requested", "Rejected"]),
                ].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
            {page === "Support Tickets" && (
              <select
                aria-label="Filter account type"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
              >
                {["All accounts", "Talent", "Business"].map((s) => (
                  <option key={s}>{s}</option>
                ))}
              </select>
            )}
          </div>
          {page === "Skill Verifications" && (
            <section className="ad-panel">
              <div className="ad-section-head">
                <div>
                  <h2>Assessment review queue</h2>
                  <p>Passing an exam alone does not publish a verified skill.</p>
                </div>
                <span className="ad-count">{filteredSkills.length} submissions</span>
              </div>
              <div className="ad-table-scroll">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Talent</th>
                      <th>Skill / assessment</th>
                      <th>Exam result</th>
                      <th>Status</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredSkills.map((s) => (
                      <tr key={s.id}>
                        <td>
                          <div className="ad-person">
                            <Initials value={s.initials} />
                            <span>
                              <b>{s.name}</b>
                              <small>{s.id}</small>
                            </span>
                          </div>
                        </td>
                        <td>
                          <b>{s.skill}</b>
                          <small>{s.submitted}</small>
                        </td>
                        <td>
                          <b>{s.score}%</b>
                          <small>
                            {s.correct}/{s.total} correct · {s.duration}
                          </small>
                        </td>
                        <td>
                          <Badge>{s.status}</Badge>
                        </td>
                        <td>
                          <button
                            className="ad-button ad-button-light"
                            onClick={() => open("skill", s.id)}
                          >
                            Review <ArrowRight size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filteredSkills.length && <Empty>Try another search or status.</Empty>}
            </section>
          )}
          {page === "Business Verifications" && (
            <section className="ad-panel">
              <div className="ad-section-head">
                <div>
                  <h2>Business applications</h2>
                  <p>Review registration, ownership, and supporting documents together.</p>
                </div>
                <span className="ad-count">{filteredBusinesses.length} applications</span>
              </div>
              <div className="ad-table-scroll">
                <table className="ad-table">
                  <thead>
                    <tr>
                      <th>Business</th>
                      <th>Submitted by</th>
                      <th>Documents</th>
                      <th>Status</th>
                      <th>Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredBusinesses.map((b) => (
                      <tr key={b.id}>
                        <td>
                          <div className="ad-person">
                            <Initials value={b.initials} />
                            <span>
                              <b>{b.name}</b>
                              <small>
                                {b.type} · {b.id}
                              </small>
                            </span>
                          </div>
                        </td>
                        <td>
                          <b>{b.owner}</b>
                          <small>{b.submitted}</small>
                        </td>
                        <td>
                          <span className="ad-inline">
                            <FileText size={17} />
                            {b.files.length} files
                          </span>
                        </td>
                        <td>
                          <Badge>{b.status}</Badge>
                        </td>
                        <td>
                          <button
                            className="ad-button ad-button-light"
                            onClick={() => open("business", b.id)}
                          >
                            Review <ArrowRight size={15} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!filteredBusinesses.length && <Empty>No matching business applications.</Empty>}
            </section>
          )}
          {page === "Support Tickets" && (
            <section className="ad-panel">
              <div className="ad-section-head">
                <div>
                  <h2>Shared support inbox</h2>
                  <p>Account, verification, and project requests from talent and businesses.</p>
                </div>
                <span className="ad-count">{filteredTickets.length} tickets</span>
              </div>
              <div className="ad-ticket-list">
                {filteredTickets.map((t) => (
                  <button className="ad-ticket-row" key={t.id} onClick={() => open("ticket", t.id)}>
                    <Initials value={t.initials} />
                    <span className="ad-ticket-summary">
                      <b>{t.subject}</b>
                      <small>
                        {t.name} · {t.id} · {t.category}
                      </small>
                    </span>
                    <Badge>{t.role}</Badge>
                    <Badge>{t.priority}</Badge>
                    <Badge>{t.status}</Badge>
                    <ChevronRight size={18} />
                  </button>
                ))}
              </div>
              {!filteredTickets.length && <Empty>No tickets match these filters.</Empty>}
            </section>
          )}
          {page === "Review History" && (
            <section className="ad-panel">
              <div className="ad-section-head">
                <div>
                  <h2>Session activity</h2>
                  <p>
                    Sample actions taken here, with review reasons kept alongside each decision.
                  </p>
                </div>
                <span className="ad-count">{filteredEvents.length} actions</span>
              </div>
              {filteredEvents.map((e) => (
                <article className="ad-history" key={e.id}>
                  <span className="ad-history-icon">
                    <History size={18} />
                  </span>
                  <div>
                    <b>
                      {e.action} · {e.subject}
                    </b>
                    <p>{e.detail}</p>
                    <small>You · Admin reviewer · {e.time}</small>
                  </div>
                </article>
              ))}
              {!filteredEvents.length && (
                <Empty>
                  {events.length
                    ? "No actions match your search."
                    : "Review a submission or handle a ticket to start the activity record."}
                </Empty>
              )}
            </section>
          )}
        </>
      )}
      {(skill || business) && (
        <Modal
          title={skill ? "Review skill assessment" : "Review business application"}
          onClose={() => setSelection(null)}
        >
          <div className="ad-modal-body">
            <div className="ad-review-identity">
              <Initials value={(skill || business)!.initials} />
              <div>
                <h3>{(skill || business)!.name}</h3>
                <p>
                  {(skill || business)!.id} · {(skill || business)!.submitted}
                </p>
              </div>
              <Badge>{(skill || business)!.status}</Badge>
            </div>
            {skill && (
              <>
                <div className="ad-review-info">
                  <div>
                    <small>Skill being reviewed</small>
                    <b>{skill.skill}</b>
                  </div>
                  <div>
                    <small>Exam score</small>
                    <b>
                      {skill.score}% · {skill.correct}/{skill.total}
                    </b>
                  </div>
                  <div>
                    <small>Completion time</small>
                    <b>{skill.duration}</b>
                  </div>
                </div>
                <div className="ad-policy">
                  <ShieldCheck size={20} />
                  <p>
                    <b>Passport publication requires admin approval.</b> This demo does not publish
                    a skill. A score is one piece of evidence, not an automatic verification
                    decision.
                  </p>
                </div>
                <h3 className="ad-subheading">Assessment breakdown</h3>
                {skill.sections.map((s) => (
                  <div className="ad-score" key={s.label}>
                    <div>
                      <span>{s.label}</span>
                      <b>{s.score}%</b>
                    </div>
                    <progress max={100} value={s.score} />
                  </div>
                ))}
                <h3 className="ad-subheading">
                  Answer evidence <small>Selected sample answers</small>
                </h3>
                {skill.answers.map((a, i) => (
                  <article className="ad-answer" key={a.question}>
                    <div>
                      <b>
                        {i + 1}. {a.question}
                      </b>
                      <Badge>{a.correct ? "Correct" : "Needs review"}</Badge>
                    </div>
                    <p>
                      <strong>Submitted answer:</strong> {a.answer}
                    </p>
                    <small>Expected: {a.expected}</small>
                  </article>
                ))}
              </>
            )}
            {business && (
              <>
                <div className="ad-review-info">
                  <div>
                    <small>Business owner</small>
                    <b>{business.owner}</b>
                  </div>
                  <div>
                    <small>Contact</small>
                    <b>{business.email}</b>
                  </div>
                  <div>
                    <small>Location</small>
                    <b>{business.address}</b>
                  </div>
                </div>
                <div className="ad-policy">
                  <Building2 size={20} />
                  <p>
                    <b>Inspect the evidence before deciding.</b> Check that registration, ownership,
                    and business details agree. Every file here is an illustrative sample.
                  </p>
                </div>
                <h3 className="ad-subheading">Submitted documents</h3>
                <div className="ad-doc-tabs" role="group" aria-label="Select document">
                  {business.files.map((f, i) => (
                    <button
                      className={i === selectedFile ? "selected" : ""}
                      key={f.name}
                      onClick={() => setSelectedFile(i)}
                      aria-pressed={i === selectedFile}
                    >
                      <FileText size={18} />
                      <span>
                        <b>{f.name}</b>
                        <small>
                          {f.kind} · {f.size}
                        </small>
                      </span>
                    </button>
                  ))}
                </div>
                <DocumentPreview file={business.files[selectedFile] || business.files[0]} isLive={isLive} />
              </>
            )}
            {(skill || business)!.status !== "Pending" ? (
              <div className="ad-policy">
                <CheckCircle2 size={20} />
                <p>
                  <b>Decision recorded: {(skill || business)!.status}</b>
                  <br />
                  {(skill || business)!.note || "Reviewed sample record."}
                </p>
              </div>
            ) : (
              <>
                <label className="ad-note-label" htmlFor="admin-review-note">
                  Review notes / reason <small>Required when requesting changes or rejecting</small>
                </label>
                <textarea
                  id="admin-review-note"
                  rows={3}
                  value={reviewNote}
                  onChange={(e) => {
                    setReviewNote(e.target.value);
                    setError("");
                  }}
                  placeholder="Describe what you checked or what needs to be corrected…"
                />
                {error && (
                  <p className="ad-error" role="alert">
                    {error}
                  </p>
                )}
                <div className="ad-decision-actions">
                  <button className="ad-button ad-button-danger" onClick={() => decide("Rejected")}>
                    Reject
                  </button>
                  <button
                    className="ad-button ad-button-light"
                    onClick={() => decide("Changes requested")}
                  >
                    Request changes
                  </button>
                  <button
                    className="ad-button ad-button-primary"
                    onClick={() => decide("Approved")}
                  >
                    <Check size={16} /> Approve {skill ? "skill" : "business"}
                  </button>
                </div>
                <p className="ad-local-note">
                  Demo decision only. No message, badge, or verification is sent to a live account.
                </p>
              </>
            )}
          </div>
        </Modal>
      )}
      {ticket && (
        <Modal title={ticket.subject} onClose={() => setSelection(null)}>
          <div className="ad-modal-body">
            <div className="ad-review-identity">
              <Initials value={ticket.initials} />
              <div>
                <h3>{ticket.name}</h3>
                <p>
                  {ticket.id} · {ticket.role} · {ticket.category}
                </p>
              </div>
              <Badge>{ticket.status}</Badge>
            </div>
            <div className="ad-ticket-controls">
              <label>
                Priority
                <select
                  value={ticket.priority}
                  onChange={(e) =>
                    updateTicket(
                      { priority: e.target.value as Ticket["priority"] },
                      "Priority updated",
                    )
                  }
                >
                  <option>Normal</option>
                  <option>High</option>
                </select>
              </label>
              <label>
                Ticket status
                <select
                  value={ticket.status}
                  onChange={(e) =>
                    updateTicket({ status: e.target.value as Ticket["status"] }, "Status updated")
                  }
                >
                  <option>Open</option>
                  <option>In progress</option>
                  <option>Resolved</option>
                </select>
              </label>
              <button
                className="ad-button ad-button-light"
                disabled={ticket.assigned}
                onClick={() =>
                  updateTicket(
                    {
                      assigned: true,
                      status: ticket.status === "Open" ? "In progress" : ticket.status,
                    },
                    "Assigned to you",
                  )
                }
              >
                {ticket.assigned ? "Assigned to you" : "Assign to me"}
              </button>
            </div>
            <div className="ad-conversation">
              {ticket.messages.map((m, i) => (
                <article
                  className={`ad-message ${m.author.startsWith("You") ? "ad-message-admin" : ""} ${m.internal ? "ad-message-internal" : ""}`}
                  key={`${ticket.id}-${i}`}
                >
                  <small>
                    {m.author}
                    {m.internal ? " · Internal note" : ""}
                  </small>
                  <p>{m.body}</p>
                </article>
              ))}
            </div>
            {ticket.status === "Resolved" ? (
              <div className="ad-policy">
                <CheckCircle2 size={20} />
                <p>This ticket is resolved. Change its status to reopen the conversation.</p>
              </div>
            ) : (
              <div className="ad-composer">
                <label className="ad-check">
                  <input
                    type="checkbox"
                    checked={internal}
                    onChange={(e) => setInternal(e.target.checked)}
                  />{" "}
                  Internal note (visible to admins only)
                </label>
                <label className="ad-note-label" htmlFor="admin-ticket-reply">
                  {internal ? "Add a team note" : "Write a support reply"}
                </label>
                <textarea
                  id="admin-ticket-reply"
                  rows={4}
                  value={reply}
                  onChange={(e) => setReply(e.target.value)}
                  placeholder={
                    internal
                      ? "Context for the review team…"
                      : "Help the requester with a clear next step…"
                  }
                />
                <div className="ad-composer-footer">
                  <small>Demo conversation only. Nothing is delivered.</small>
                  <button
                    className="ad-button ad-button-primary"
                    onClick={sendReply}
                    disabled={!reply.trim()}
                  >
                    <Send size={16} />
                    {internal ? "Save note" : isLive ? "Send reply" : "Add demo reply"}
                  </button>
                </div>
              </div>
            )}
          </div>
        </Modal>
      )}
      <div className="ad-toast" role="status" aria-live="polite">
        {notice && (
          <>
            <CheckCircle2 size={18} />
            {notice}
          </>
        )}
      </div>
    </main>
  );
}

export function AdminPreview() {
  const [page, setPage] = useState<ReviewPage>("Platform Overview");
  const [menu, setMenu] = useState(false);
  return (
    <div className="ad-preview-shell">
      {menu && (
        <button
          className="ad-nav-backdrop"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        />
      )}
      <aside className={`ad-sidebar ${menu ? "ad-sidebar-open" : ""}`}>
        <a className="ad-brand" href="/">
          <img src="/logo-mark.png" alt="" />
          GAWA<span>ADMIN</span>
        </a>
        <p className="ad-eyebrow">THE REVIEW WORKSPACE</p>
        <nav aria-label="Admin navigation">
          {reviewPages.map((p, i) => {
            const Icon = icons[i];
            return (
              <button
                key={p}
                className={p === page ? "active" : ""}
                aria-current={p === page ? "page" : undefined}
                onClick={() => {
                  setPage(p);
                  setMenu(false);
                }}
              >
                <Icon size={19} />
                {p}
              </button>
            );
          })}
        </nav>
        <div className="ad-side-foot">
          <Fingerprint size={30} />
          <b>Make work. Leave proof.</b>
          <p>A little care behind every trusted connection.</p>
          <span>Interface preview · no live data</span>
          <a href="/">
            <ArrowLeft size={15} /> Back to GAWA
          </a>
        </div>
      </aside>
      <div className="ad-preview-main">
        <header className="ad-topbar">
          <button
            className="ad-icon ad-mobile-menu"
            onClick={() => setMenu(!menu)}
            aria-label="Open navigation"
          >
            <Menu size={20} />
          </button>
          <span>
            Workspace <ChevronRight size={14} />
            <b>{page}</b>
          </span>
          <span className="ad-topbar-user">
            <LivePulseDot color="#22c55e" />
            Admin preview
            <Initials value="AD" />
          </span>
        </header>
        <AnimatePresence mode="wait">
          <PageTransition key={page}>
            <AdminConsole page={page} onNavigate={setPage} />
          </PageTransition>
        </AnimatePresence>
      </div>
    </div>
  );
}

/** Live-wired Review Desk when `live` props are provided; falls back to demo data otherwise. */
export function AdminReviewDesk({ live }: { live?: LiveReviewDeskProps }) {
  const [page, setPage] = useState<ReviewPage>("Platform Overview");
  return (
    <div>
      <nav className="ad-preview-tabs" aria-label="Review desk sections">
        {reviewPages.map((item) => (
          <motion.button
            key={item}
            whileTap={{ scale: 0.97 }}
            aria-current={page === item ? "page" : undefined}
            className={page === item ? "active" : ""}
            onClick={() => setPage(item)}
            style={{ position: "relative" }}
          >
            {item}
          </motion.button>
        ))}
      </nav>
      <AnimatePresence mode="wait">
        <PageTransition key={page}>
          <AdminConsole page={page} onNavigate={setPage} live={live} />
        </PageTransition>
      </AnimatePresence>
    </div>
  );
}
