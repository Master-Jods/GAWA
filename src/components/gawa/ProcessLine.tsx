"use client";

import {
  AlertCircle,
  BadgeCheck,
  Check,
  Clock3,
  ExternalLink,
  FileCheck2,
  FileText,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

export interface ProcessStep {
  label: string;
  caption?: string;
  state: "done" | "active" | "pending" | "rejected";
}

export function ProcessLine({
  steps,
  size = "md",
  ariaLabel = "Application process tracker",
}: {
  steps: ProcessStep[];
  size?: "sm" | "md" | "lg";
  ariaLabel?: string;
}) {
  return (
    <ol
      className={`gawa-process-line gawa-process-${size}`}
      aria-label={ariaLabel}
    >
      {steps.map((step, idx) => {
        const next = steps[idx + 1];
        const connectorState =
          step.state === "done" &&
          (next?.state === "done" || next?.state === "active")
            ? "is-done"
            : step.state === "done" && next?.state === "rejected"
            ? "is-rejected"
            : step.state === "active"
            ? "is-partial"
            : "";

        return (
          <li key={`${idx}-${step.label}`} className={`gawa-process-step is-${step.state}`}>
            <div className="gawa-process-rail">
              <span className="gawa-process-node" aria-hidden="true">
                {step.state === "rejected" ? (
                  <AlertCircle size={size === "lg" ? 18 : 14} strokeWidth={2.5} />
                ) : (
                  <span className="gawa-process-num">{idx + 1}</span>
                )}
                {step.state === "done" && (
                  <span className="gawa-process-check-pin">
                    <Check size={10} strokeWidth={3.2} />
                  </span>
                )}
              </span>
              {idx < steps.length - 1 && (
                <span
                  className={`gawa-process-connector ${connectorState}`}
                  aria-hidden="true"
                />
              )}
            </div>
            <div className="gawa-process-meta">
              <b>{step.label}</b>
              {step.caption && <small>{step.caption}</small>}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

function formatShortDate(dateValue?: string | null) {
  if (!dateValue) return undefined;
  const parsed = Date.parse(dateValue);
  if (!Number.isFinite(parsed)) return undefined;
  return new Date(parsed).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
  });
}

export function buildVerificationSteps(submission?: any): ProcessStep[] {
  if (!submission) {
    return [
      {
        label: "Upload Resume & Proof",
        caption: "Fill form below",
        state: "active",
      },
      {
        label: "Submitted",
        caption: "Sent to GAWA",
        state: "pending",
      },
      {
        label: "Processed by Admin",
        caption: "Reviewing files",
        state: "pending",
      },
      {
        label: "Approved",
        caption: "Project-Proven icon",
        state: "pending",
      },
    ];
  }

  const expiresMs = submission.expires_at ? Date.parse(submission.expires_at) : null;
  const isExpired =
    submission.status === "expired" ||
    (expiresMs !== null && Number.isFinite(expiresMs) && expiresMs <= Date.now());
  const effectiveStatus = isExpired ? "expired" : submission.status;

  const isSubmittedOnly = effectiveStatus === "submitted";
  const isAdminProcessing = effectiveStatus === "in_review";
  const isVerified = effectiveStatus === "verified";
  const isRejected = effectiveStatus === "rejected";

  const submittedDate = formatShortDate(submission.submitted_at || submission.created_at);
  const reviewedDate = formatShortDate(submission.reviewed_at);

  return [
    {
      label: "Resume & Proof",
      caption: "Attached",
      state: "done",
    },
    {
      label: "Submitted",
      caption: submittedDate || "Received",
      state: isSubmittedOnly ? "active" : "done",
    },
    {
      label: "Processed by Admin",
      caption: isAdminProcessing
        ? "In progress"
        : isVerified || isRejected || isExpired
        ? reviewedDate || "Reviewed"
        : "Waiting in queue",
      state: isAdminProcessing
        ? "active"
        : isVerified || isRejected || isExpired
        ? "done"
        : "pending",
    },
    {
      label: isRejected
        ? "Rejected"
        : isExpired
        ? "Expired"
        : "Approved",
      caption: isVerified
        ? "Project-Proven active"
        : isRejected
        ? reviewedDate
          ? `Rejected · ${reviewedDate}`
          : "See reason below"
        : isExpired
        ? "Resubmit proof"
        : "Pending decision",
      state: isVerified
        ? "done"
        : isRejected || isExpired
        ? "rejected"
        : "pending",
    },
  ];
}

function parseRejectionNote(raw?: string | null): {
  category: string | null;
  detail: string;
} {
  const text = String(raw || "").trim();
  if (!text) {
    return {
      category: null,
      detail:
        "Your submitted Resume or Proof of Work did not meet verification requirements. Please review your files and resubmit.",
    };
  }
  const match = text.match(/^\[([^\]]+)\]\s*(.*)$/);
  if (match) {
    return {
      category: match[1].trim(),
      detail: match[2].trim() || match[1].trim(),
    };
  }
  return { category: null, detail: text };
}

export function RejectionReasonCallout({
  submission,
  onResubmit,
}: {
  submission: any;
  onResubmit?: (submission: any) => void;
}) {
  const { category, detail } = parseRejectionNote(submission?.review_notes);
  const reviewedDate = formatShortDate(submission?.reviewed_at);

  return (
    <div className="rejection-reason-box" role="alert">
      <div className="rejection-reason-head">
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <AlertCircle size={18} color="#dc2626" />
          <b>Why this verification was rejected</b>
          {category && <span className="rejection-reason-tag">{category}</span>}
        </div>
        {reviewedDate && <small>Reviewed {reviewedDate}</small>}
      </div>
      <p className="rejection-reason-detail">{detail}</p>
      {onResubmit && (
        <div className="rejection-reason-actions">
          <button
            type="button"
            className="btn btn-primary btn-sm"
            onClick={() => onResubmit(submission)}
          >
            <RotateCcw size={14} /> Fix &amp; Resubmit Verification
          </button>
        </div>
      )}
    </div>
  );
}

export function ProofApplicationCard({
  submission,
  onResubmit,
}: {
  submission: any;
  onResubmit?: (submission: any) => void;
}) {
  const expiresMs = submission.expires_at ? Date.parse(submission.expires_at) : null;
  const isExpired =
    submission.status === "expired" ||
    (expiresMs !== null && Number.isFinite(expiresMs) && expiresMs <= Date.now());
  const effectiveStatus = isExpired ? "expired" : submission.status;

  const isSubmittedOnly = effectiveStatus === "submitted";
  const isAdminProcessing = effectiveStatus === "in_review";
  const isVerified = effectiveStatus === "verified";
  const isRejected = effectiveStatus === "rejected";

  const steps = buildVerificationSteps(submission);

  const badgeTone = isVerified
    ? "green"
    : isRejected || isExpired
    ? "red"
    : isAdminProcessing
    ? "blue"
    : "amber";

  const badgeText = isVerified
    ? "Approved · Project-Proven"
    : isRejected
    ? "Rejected"
    : isExpired
    ? "Expired"
    : isAdminProcessing
    ? "Processed by Admin"
    : "Submitted";

  const files: any[] = Array.isArray(submission.evidence_files)
    ? submission.evidence_files
    : [];
  const resume = submission.resume_file || null;

  return (
    <div className="proof-application-card">
      <div className="proof-app-head">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            {isVerified ? (
              <BadgeCheck size={20} color="#15803d" />
            ) : isAdminProcessing ? (
              <ShieldCheck size={19} color="#087ead" />
            ) : (
              <Clock3 size={18} color={isRejected ? "#dc2626" : "#b66c04"} />
            )}
            <b>{submission.skill_name}</b>
          </div>
          {submission.portfolio_title && (
            <small className="proof-app-subtitle">
              Proof Project: <b>{submission.portfolio_title}</b>
            </small>
          )}
        </div>
        <span className={`badge badge-${badgeTone}`}>{badgeText}</span>
      </div>

      <ProcessLine
        steps={steps}
        size="md"
        ariaLabel={`${submission.skill_name} verification progress`}
      />

      {isRejected && (
        <RejectionReasonCallout submission={submission} onResubmit={onResubmit} />
      )}

      {submission.role_summary && (
        <p className="proof-app-summary">{submission.role_summary}</p>
      )}

      {(resume || files.length > 0 || submission.external_url) && (
        <div className="proof-app-links">
          {resume &&
            (resume.signed_url ? (
              <a
                href={resume.signed_url}
                target="_blank"
                rel="noreferrer"
                className="proof-link-pill proof-link-resume"
              >
                <FileCheck2 size={13} /> Resume: {resume.name} <ExternalLink size={12} />
              </a>
            ) : (
              <span className="proof-link-pill proof-link-resume">
                <FileCheck2 size={13} /> Resume: {resume.name}
              </span>
            ))}
          {files.map((f: any, idx: number) =>
            f.signed_url ? (
              <a
                key={f.path || idx}
                href={f.signed_url}
                target="_blank"
                rel="noreferrer"
                className="proof-link-pill"
              >
                <FileText size={13} /> Proof: {f.name || "File"} <ExternalLink size={12} />
              </a>
            ) : (
              <span key={f.path || idx} className="proof-link-pill">
                <FileText size={13} /> Proof: {f.name || "File"}
              </span>
            )
          )}
          {submission.external_url && (
            <a
              href={submission.external_url}
              target="_blank"
              rel="noreferrer"
              className="proof-link-pill"
            >
              Project link <ExternalLink size={12} />
            </a>
          )}
        </div>
      )}

      {isSubmittedOnly && (
        <small style={{ color: "#475785", fontSize: 13 }}>
          Your Resume and Proof of Work have been submitted. Waiting for a GAWA administrator to begin review.
        </small>
      )}
      {isAdminProcessing && (
        <small style={{ color: "#087ead", fontSize: 13, fontWeight: 600 }}>
          A GAWA administrator is currently processing your Resume and Proof of Work.
        </small>
      )}

      {isExpired && onResubmit && (
        <div style={{ marginTop: 8, display: "flex", justifyContent: "flex-end" }}>
          <button
            type="button"
            className="btn btn-white btn-sm"
            onClick={() => onResubmit(submission)}
          >
            <RotateCcw size={14} /> Update &amp; resubmit verification
          </button>
        </div>
      )}
    </div>
  );
}
