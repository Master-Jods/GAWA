"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  LifeBuoy,
  Search,
  Send,
} from "lucide-react";
import { createSupportTicket, fetchSupportTickets } from "@/lib/api/projects";
import {
  AnimatedEmptyState,
  GAWA_EASE,
  MorphingTabs,
  ShimmerSkeleton,
  Spinner,
} from "@/components/motion";

interface FaqItem {
  id: string;
  topic: string;
  question: string;
  answer: string;
}

const GAWA_FAQS: FaqItem[] = [
  {
    id: "biz-docs",
    topic: "Business Verification",
    question: "What documents are required to verify a business account on GAWA (including MSMEs & startups)?",
    answer:
      "GAWA supports both established companies and small MSMEs/startups. You only need (1) an Authorized Representative Government ID plus (2) at least ONE proof of business: DTI Certificate (Sole Proprietorship), SEC/CDA Certificate, Barangay/Mayor's Permit, or—for early-stage startups without permits yet—your official business website or active social page. BIR Form 2303 is optional for MSMEs.",
  },
  {
    id: "biz-why",
    topic: "Business Verification",
    question: "How long does Business Verification take, and can we post projects before approval?",
    answer:
      "Verification reviews are handled by GAWA administrators and typically complete within 1–2 business days. You can prepare project drafts anytime, and once verified, your listings display the Verified Business badge so Filipino talents know your company is legitimate.",
  },
  {
    id: "biz-mismatch",
    topic: "Business Verification",
    question: "Why was our business verification marked 'Needs Revision'?",
    answer:
      "Common reasons include blurry or cropped certificate images, an expired Mayor's Permit, or a business name on your profile that does not match your DTI/SEC/BIR records. Open Settings → Verification to check the admin's review note and replace the affected file.",
  },
  {
    id: "post-brief",
    topic: "Posting & Hiring",
    question: "How do I write a clear project brief that attracts qualified Filipino talents?",
    answer:
      "Include plain-language objectives, concrete expected deliverables, realistic PHP budget, duration, and required skills. Clear scopes help GAWA match talents accurately based on actual skill overlap and verified skill badges.",
  },
  {
    id: "hire-stage",
    topic: "Posting & Hiring",
    question: "How do shortlisting, rejecting, and hiring work in the Applicant Pipeline?",
    answer:
      "Open Applications to review proposals and attached work samples. Move candidates from New → Under Review → Shortlisted, or decline with Reject. Clicking Accept on a shortlisted candidate automatically creates a project contract with the agreed PHP budget and unlocks the Active Project workspace.",
  },
  {
    id: "passport-diff",
    topic: "Skill Passport & Assessments",
    question: "What makes GAWA's Skill Passport different from a regular resume?",
    answer:
      "Instead of listing unverified claims, GAWA's Skill Passport separates self-reported skills from Verified Skill Badges (earned by passing server-graded assessments at 80% or higher), links proof-of-work case studies, and records completed platform collaborations.",
  },
  {
    id: "workspace-deliv",
    topic: "Workspace & Deliverables",
    question: "How do milestones, tasks, and deliverables work after hiring?",
    answer:
      "Inside Active Projects, both the business and talent share a milestone checklist. Talents check off tasks and submit deliverable links or files; business owners review submissions, request revisions if needed, or mark the contract complete once satisfied.",
  },
  {
    id: "security-2fa",
    topic: "Account & Security",
    question: "Why does GAWA require Google Authenticator (2FA) on login?",
    answer:
      "To protect client business documents, project briefs, and talent credentials, GAWA enforces two-factor authentication using an authenticator app (Google Authenticator, Authy, or 1Password). If you ever lose access to your authenticator device, submit a Support Ticket under Account & Security.",
  },
];

const TOPICS = [
  "All",
  "Business Verification",
  "Posting & Hiring",
  "Skill Passport & Assessments",
  "Workspace & Deliverables",
  "Account & Security",
];

export function HelpSupportCenter({
  role,
  toast,
  onOpenVerification,
}: {
  role: "talent" | "business" | "admin";
  toast: (msg: string) => void;
  onOpenVerification?: () => void;
}) {
  const [search, setSearch] = useState("");
  const [topic, setTopic] = useState("All");
  const [openFaqId, setOpenFaqId] = useState<string>("biz-docs");
  const [tickets, setTickets] = useState<any[]>([]);
  const [loadingTickets, setLoadingTickets] = useState(true);

  const [category, setCategory] = useState(
    role === "business" ? "Business Verification" : "Project & Hiring"
  );
  const [priority, setPriority] = useState("normal");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadTickets = async () => {
    setLoadingTickets(true);
    const list = await fetchSupportTickets();
    setTickets(list);
    setLoadingTickets(false);
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const filteredFaqs = useMemo(() => {
    return GAWA_FAQS.filter((f) => {
      const matchesTopic = topic === "All" || f.topic === topic;
      const matchesSearch =
        !search.trim() ||
        `${f.question} ${f.answer} ${f.topic}`
          .toLowerCase()
          .includes(search.toLowerCase());
      return matchesTopic && matchesSearch;
    });
  }, [search, topic]);

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    const res = await createSupportTicket({
      category,
      priority,
      subject: subject.trim(),
      description: description.trim(),
    });
    setSubmitting(false);
    if (!res.success) {
      toast(res.error || "Could not submit ticket");
      return;
    }
    setSubject("");
    setDescription("");
    toast("Support ticket submitted! Our team will respond soon.");
    await loadTickets();
  };

  return (
    <main className="page">
      <div className="page-title">
        <div>
          <span>GAWA HELP & SUPPORT CENTER</span>
          <h1>Frequently Asked Questions & Support Tickets</h1>
          <p>
            Find quick answers on business verification, project hiring, and Skill Passports—or send a ticket directly to GAWA support.
          </p>
        </div>
        {role === "business" && onOpenVerification && (
          <button className="btn btn-primary" onClick={onOpenVerification}>
            Go to Business Verification
          </button>
        )}
      </div>

      <div className="portfolio-grid">
        <section className="panel" style={{ display: "grid", gap: 14 }}>
          <div className="panel-title">
            <div>
              <b>Frequently Asked Questions</b>
              <span>Quick answers tailored for GAWA businesses and talents</span>
            </div>
          </div>

          <div className="search-filter" style={{ marginBottom: 4 }}>
            <div>
              <Search />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search FAQs (e.g. DTI, BIR, verification, hiring)…"
              />
            </div>
          </div>

          <div style={{ marginBottom: 4 }}>
            <MorphingTabs
              layoutId="faq-topic-pill"
              value={topic}
              onChange={setTopic}
              items={TOPICS.map((t) => ({ value: t, label: t }))}
            />
          </div>

          <div style={{ display: "grid", gap: 10 }}>
            {filteredFaqs.length === 0 ? (
              <AnimatedEmptyState
                icon={<HelpCircle size={24} />}
                title="No matching FAQs found"
                description="Try a different keyword or submit a support ticket on the right."
                actionLabel="Clear filters"
                onAction={() => {
                  setSearch("");
                  setTopic("All");
                }}
              />
            ) : (
              filteredFaqs.map((faq) => {
                const isOpen = openFaqId === faq.id;
                return (
                  <motion.div
                    layout
                    key={faq.id}
                    style={{
                      border: isOpen ? "1.5px solid #162660" : "1px solid #E2D2BC",
                      borderRadius: 14,
                      background: isOpen ? "#E5F1FE" : "#FFFDF9",
                      overflow: "hidden",
                      transition: "border-color 0.2s ease, background-color 0.2s ease",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqId(isOpen ? "" : faq.id)}
                      style={{
                        width: "100%",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 12,
                        padding: "14px 16px",
                        textAlign: "left",
                        background: "transparent",
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <HelpCircle size={18} color="#162660" style={{ flexShrink: 0 }} />
                        <b style={{ fontSize: 15.5, color: "#162660" }}>{faq.question}</b>
                      </div>
                      <motion.span
                        animate={{ rotate: isOpen ? 180 : 0 }}
                        transition={{ duration: 0.24, ease: GAWA_EASE }}
                        style={{ display: "inline-flex", flexShrink: 0 }}
                      >
                        <ChevronDown size={18} />
                      </motion.span>
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: "auto" }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.24, ease: GAWA_EASE }}
                          style={{ overflow: "hidden" }}
                        >
                          <div
                            style={{
                              padding: "0 16px 16px 44px",
                              fontSize: 14.5,
                              lineHeight: 1.6,
                              color: "#2E3D6B",
                            }}
                          >
                            <span
                              className="badge badge-blue"
                              style={{ marginBottom: 8, display: "inline-block" }}
                            >
                              {faq.topic}
                            </span>
                            <p style={{ margin: 0 }}>{faq.answer}</p>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </motion.div>
                );
              })
            )}
          </div>
        </section>

        <div style={{ display: "grid", gap: 16 }}>
          <section className="panel">
            <div className="panel-title">
              <div>
                <b>Submit a Support Ticket</b>
                <span>Need personal help? Send your concern to a GAWA administrator.</span>
              </div>
              <LifeBuoy size={20} color="#162660" />
            </div>

            <form
              onSubmit={handleSubmitTicket}
              className="creation-form"
              style={{ display: "grid", gap: 12 }}
            >
              <div className="form-grid">
                <label>
                  Category
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="Business Verification">Business Verification</option>
                    <option value="Project & Hiring">Project & Hiring</option>
                    <option value="Payments & Billing">Payments & Billing</option>
                    <option value="Account & Security">Account & Security</option>
                    <option value="Technical Issue">Technical Issue</option>
                    <option value="Other">Other</option>
                  </select>
                </label>
                <label>
                  Priority
                  <select
                    value={priority}
                    onChange={(e) => setPriority(e.target.value)}
                  >
                    <option value="low">Low</option>
                    <option value="normal">Normal</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </label>
              </div>
              <label>
                Subject
                <input
                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  placeholder="e.g. Need help verifying our SEC certificate"
                  required
                />
              </label>
              <label>
                Describe your issue
                <textarea
                  rows={4}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Share details of the problem or error you encountered so we can resolve it quickly…"
                  required
                />
              </label>
              <motion.button
                whileTap={{ scale: 0.97 }}
                type="submit"
                className={`btn btn-primary full ${submitting ? "is-loading" : ""}`}
                disabled={submitting}
              >
                {submitting ? <Spinner size={16} /> : <Send size={16} />}
                {submitting ? "Submitting ticket…" : "Submit support ticket"}
              </motion.button>
            </form>
          </section>

          <section className="panel">
            <div className="panel-title">
              <div>
                <b>My Support Tickets</b>
                <span>Track updates and replies from GAWA administrators</span>
              </div>
            </div>

            {loadingTickets ? (
              <ShimmerSkeleton variant="row" count={2} />
            ) : tickets.length === 0 ? (
              <AnimatedEmptyState
                icon={<LifeBuoy size={24} />}
                title="No support tickets submitted yet"
                description="If you submit a ticket above, its status and admin reply will appear here."
              />
            ) : (
              <div style={{ display: "grid", gap: 10 }}>
                {tickets.map((t) => {
                  const tone =
                    t.status === "resolved" || t.status === "closed"
                      ? "badge-green"
                      : t.status === "in_progress"
                      ? "badge-blue"
                      : "badge-amber";
                  return (
                    <div className="portfolio-sample-card" key={t.id}>
                      <div className="portfolio-sample-head">
                        <b>{t.subject}</b>
                        <span className={`badge ${tone}`}>
                          {String(t.status).replace("_", " ")}
                        </span>
                      </div>
                      <p style={{ marginBottom: 6 }}>
                        {t.category} · Priority: {t.priority}
                      </p>
                      <p>{t.description}</p>
                      {t.admin_reply && (
                        <div
                          style={{
                            marginTop: 8,
                            padding: "10px 12px",
                            borderRadius: 10,
                            background: "#D0E6FD",
                            border: "1px solid #9AC6F9",
                            fontSize: 14,
                            color: "#162660",
                          }}
                        >
                          <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                            <CheckCircle2 size={15} color="#162660" />
                            <b>Admin Response</b>
                          </div>
                          <span>{t.admin_reply}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </main>
  );
}
