"use client";

import { useEffect, useState } from "react";
import {
  CheckCircle2,
  Clock3,
  ExternalLink,
  FileText,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Upload,
} from "lucide-react";
import { supabase } from "@/lib/supabase/client";
import { fetchBusinessVerification } from "@/lib/api/projects";

const REQUIRED_DOCS = [
  {
    key: "rep_id",
    title: "Authorized Representative Government ID",
    badge: "Required",
    desc: "Clear photo/scan of a valid Philippine government ID (PhilSys, Passport, Driver's License, or UMID) of the owner or representative.",
  },
  {
    key: "registration_cert",
    title: "DTI / SEC / CDA Registration Certificate",
    badge: "Choose 1 Business Proof",
    desc: "DTI Business Name Certificate (Sole Proprietorship / MSME), SEC Certificate (Corporation/OPC/Partnership), or CDA Certificate (Cooperative).",
  },
  {
    key: "mayors_permit",
    title: "Barangay Clearance or Mayor's / Business Permit",
    badge: "Optional / Alternative Proof",
    desc: "Any current LGU or Barangay business clearance showing your active local business operations.",
  },
  {
    key: "bir_2303",
    title: "BIR Certificate of Registration (Form 2303)",
    badge: "Optional for MSMEs",
    desc: "Upload if available. Not required for small startups, but speeds up full corporate verification.",
  },
] as const;

export function BusinessVerificationPanel({
  toast,
}: {
  toast: (msg: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [verification, setVerification] = useState<any | null>(null);
  const [businessType, setBusinessType] = useState("sole_proprietorship");
  const [regNumber, setRegNumber] = useState("");
  const [tinNumber, setTinNumber] = useState("");
  const [officialEmail, setOfficialEmail] = useState("");
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [uploadingSlot, setUploadingSlot] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const { business, verification: v } = await fetchBusinessVerification();
    if (v) {
      setVerification(v);
      setBusinessType(v.business_type || "sole_proprietorship");
      setRegNumber(v.registration_number || "");
      setTinNumber(v.tin_number || "");
      setOfficialEmail(v.official_email || business?.contact_email || "");
      setWebsiteUrl(v.website_url || business?.website_url || "");
    } else if (business) {
      setOfficialEmail(business.contact_email || "");
      setWebsiteUrl(business.website_url || "");
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const docsList: any[] = Array.isArray(verification?.documents)
    ? verification.documents
    : [];
  const docMap = new Map<string, any>(docsList.map((d) => [d.doc_type, d]));
  const uploadedCount = REQUIRED_DOCS.filter((d) => docMap.has(d.key)).length;
  const hasRepId = docMap.has("rep_id");
  const hasBusinessProof =
    docMap.has("registration_cert") ||
    docMap.has("mayors_permit") ||
    docMap.has("bir_2303") ||
    (businessType === "micro_startup" && websiteUrl.trim().length >= 6);
  const canSubmit = hasRepId && hasBusinessProof;
  const status = verification?.status || "not_started";

  const handleUploadDoc = async (docType: string, file?: File) => {
    if (!file) return;
    setUploadingSlot(docType);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) {
        toast("Please sign in again to upload documents");
        return;
      }

      const form = new FormData();
      form.append("doc_type", docType);
      form.append("file", file);

      const res = await fetch("/api/business/verification", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
        body: form,
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Upload failed");
        return;
      }
      setVerification(data.verification);
      toast("Document uploaded securely");
    } catch {
      toast("Could not upload document");
    } finally {
      setUploadingSlot(null);
    }
  };

  const handleRemoveDoc = async (docType: string) => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const res = await fetch("/api/business/verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "remove_document", doc_type: docType }),
      });
      const data = await res.json();
      if (res.ok) {
        setVerification(data.verification);
        toast("Document removed");
      }
    } catch {
      toast("Could not remove document");
    }
  };

  const handleSubmitVerification = async (action: "save" | "submit") => {
    if (businessType !== "micro_startup" && !regNumber.trim()) {
      toast(
        "Please enter your DTI, SEC, or CDA registration number (or select Micro / Early-Stage Startup)"
      );
      return;
    }
    setSubmitting(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session) return;
      const res = await fetch("/api/business/verification", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action,
          business_type: businessType,
          registration_number: regNumber.trim(),
          tin_number: tinNumber.trim(),
          official_email: officialEmail.trim(),
          website_url: websiteUrl.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error || "Could not submit verification");
        return;
      }
      setVerification(data.verification);
      toast(
        action === "submit"
          ? "Business verification submitted for admin review!"
          : "Business details saved"
      );
    } catch {
      toast("Could not save verification details");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div style={{ padding: "32px 12px", color: "#597285", fontSize: 15 }}>
        Loading business verification records…
      </div>
    );
  }

  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="panel-title">
        <div>
          <b>Business Verification & Legitimacy</b>
          <span>
            Verify your Philippine business registration to earn the Verified Business badge and build trust with talents.
          </span>
        </div>
        <span
          className={`badge ${
            status === "verified"
              ? "badge-green"
              : status === "rejected"
              ? "badge-red"
              : "badge-amber"
          }`}
        >
          {status === "verified"
            ? "Verified Business"
            : status === "rejected"
            ? "Needs Revision"
            : verification
            ? "Pending Admin Review"
            : "Not Submitted"}
        </span>
      </div>

      {status === "verified" && (
        <div className="verified-badge-row">
          <div>
            <ShieldCheck size={22} />
            <div>
              <b>Your business is verified on GAWA</b>
              <small style={{ display: "block", color: "#15803d", fontWeight: 500 }}>
                Talents see your Verified Business status on every project listing you publish.
              </small>
            </div>
          </div>
        </div>
      )}

      {status === "rejected" && (
        <div
          style={{
            display: "flex",
            gap: 12,
            alignItems: "flex-start",
            padding: "14px 16px",
            borderRadius: 12,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#991b1b",
          }}
        >
          <ShieldAlert size={20} style={{ flexShrink: 0, marginTop: 2 }} />
          <div>
            <b style={{ display: "block", fontSize: 15 }}>Verification requires updates</b>
            <span style={{ fontSize: 14 }}>
              {verification?.review_notes ||
                "Please double-check that your uploaded certificates match your registered business name and resubmit."}
            </span>
          </div>
        </div>
      )}

      <div
        style={{
          padding: "14px 16px",
          borderRadius: 12,
          background: "#f4f8ff",
          border: "1px solid #a6cefa",
          fontSize: 14,
          color: "#162660",
          lineHeight: 1.5,
        }}
      >
        <b>MSME &amp; Startup Friendly Verification:</b> Small businesses and startups do{" "}
        <b>not</b> need all 4 documents. Just upload <b>1 Valid Government ID</b> plus{" "}
        <b>1 Proof of Business</b> (DTI Certificate, Barangay/Mayor&apos;s Permit, or for early-stage
        startups, your official business page/website link).
      </div>

      <div className="form-grid">
        <label>
          Business structure
          <select
            value={businessType}
            onChange={(e) => setBusinessType(e.target.value)}
          >
            <option value="sole_proprietorship">Sole Proprietorship / MSME (DTI)</option>
            <option value="micro_startup">Micro / Early-Stage Startup (Fast-Track)</option>
            <option value="corporation">Corporation / OPC (SEC)</option>
            <option value="partnership">Partnership (SEC)</option>
            <option value="cooperative">Cooperative (CDA)</option>
          </select>
        </label>
        <label>
          {businessType === "micro_startup"
            ? "Registration Number (optional for early startups)"
            : "DTI / SEC / CDA Registration Number"}
          <input
            value={regNumber}
            onChange={(e) => setRegNumber(e.target.value)}
            placeholder={
              businessType === "micro_startup"
                ? "Optional — enter if already registered"
                : "e.g. BN-1234567 or CS202400123"
            }
          />
        </label>
        <label>
          BIR TIN (optional)
          <input
            value={tinNumber}
            onChange={(e) => setTinNumber(e.target.value)}
            placeholder="e.g. 000-123-456-000"
          />
        </label>
        <label>
          Official company email (or owner email)
          <input
            type="email"
            value={officialEmail}
            onChange={(e) => setOfficialEmail(e.target.value)}
            placeholder="e.g. hello@yourbusiness.ph"
          />
        </label>
        <label className="wide">
          {businessType === "micro_startup"
            ? "Business website, Facebook page, or portfolio link (required if no business permit yet)"
            : "Company website or Facebook page (optional)"}
          <input
            value={websiteUrl}
            onChange={(e) => setWebsiteUrl(e.target.value)}
            placeholder="https://yourcompany.ph or https://facebook.com/yourshop"
          />
        </label>
      </div>

      <div style={{ marginTop: 4 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            marginBottom: 10,
          }}
        >
          <b style={{ fontSize: 16, color: "#073b57" }}>
            Verification Documents ({uploadedCount}/4 uploaded · Minimum 2 for MSMEs)
          </b>
          <span style={{ fontSize: 13, color: "#597285" }}>
            PDF, JPG, PNG or WebP · Max 20 MB each
          </span>
        </div>

        <div style={{ display: "grid", gap: 12 }}>
          {REQUIRED_DOCS.map((doc) => {
            const uploaded = docMap.get(doc.key);
            const isUploading = uploadingSlot === doc.key;
            return (
              <div
                key={doc.key}
                style={{
                  border: uploaded ? "1.5px solid #bfe6ce" : "1.5px solid #d5e3ec",
                  background: uploaded ? "#f5fbf7" : "#f8fbfe",
                  borderRadius: 12,
                  padding: "14px 16px",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 14,
                  flexWrap: "wrap",
                }}
              >
                <div style={{ flex: 1, minWidth: 240 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    {uploaded ? (
                      <CheckCircle2 size={18} color="#16a34a" />
                    ) : (
                      <Clock3 size={18} color="#d88408" />
                    )}
                    <b style={{ fontSize: 15, color: "#073b57" }}>{doc.title}</b>
                    <span className={`badge ${doc.badge === "Required" ? "badge-blue" : "badge-amber"}`}>
                      {doc.badge}
                    </span>
                  </div>
                  <p style={{ fontSize: 13.5, color: "#486779", margin: "4px 0 0", lineHeight: 1.45 }}>
                    {doc.desc}
                  </p>
                  {uploaded && (
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 10,
                        marginTop: 8,
                        fontSize: 13,
                        color: "#15803d",
                        fontWeight: 600,
                      }}
                    >
                      <FileText size={15} />
                      <span>{uploaded.file_name}</span>
                      {uploaded.signed_url && (
                        <a
                          href={uploaded.signed_url}
                          target="_blank"
                          rel="noreferrer"
                          style={{
                            color: "#087ead",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          View file <ExternalLink size={13} />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <label
                    className={`btn ${uploaded ? "btn-white" : "btn-primary"} btn-sm`}
                    style={{ cursor: "pointer", margin: 0 }}
                  >
                    <Upload size={15} />
                    {isUploading
                      ? "Uploading…"
                      : uploaded
                      ? "Replace file"
                      : "Upload file"}
                    <input
                      type="file"
                      accept=".pdf,image/jpeg,image/png,image/webp"
                      style={{ display: "none" }}
                      disabled={isUploading}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        e.currentTarget.value = "";
                        handleUploadDoc(doc.key, f);
                      }}
                    />
                  </label>
                  {uploaded && status !== "verified" && (
                    <button
                      type="button"
                      className="btn btn-white btn-sm"
                      title="Remove file"
                      onClick={() => handleRemoveDoc(doc.key)}
                    >
                      <Trash2 size={15} />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      <div className="form-actions" style={{ marginTop: 6 }}>
        <button
          type="button"
          className="btn btn-white"
          disabled={submitting}
          onClick={() => handleSubmitVerification("save")}
        >
          Save draft details
        </button>
        <button
          type="button"
          className="btn btn-primary"
          disabled={submitting || !canSubmit}
          onClick={() => handleSubmitVerification("submit")}
        >
          <ShieldCheck size={17} />
          {submitting
            ? "Submitting…"
            : status === "verified"
            ? "Update & re-submit"
            : "Submit for verification"}
        </button>
      </div>
    </div>
  );
}
