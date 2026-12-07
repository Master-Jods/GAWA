export interface SkillRecord {
  id?: string;
  name: string;
  proficiency?: string;
}
export interface VerificationRecord {
  id: string;
  skill_name: string;
  status: string;
  score?: number | null;
  proof_kind?: "assessment" | "portfolio_proof";
  submitted_at?: string | null;
  reviewed_at?: string | null;
  review_notes?: string | null;
  expires_at?: string | null;
  assessment_title?: string;
  portfolio_title?: string | null;
  external_url?: string | null;
}
export interface WorkRecord {
  id: string;
  title: string;
  description?: string;
  external_url?: string;
  created_at?: string;
  company?: string;
  completed_at?: string;
  skills?: (string | { id?: string; name: string })[];
  assets?: { id?: string; file_name: string; signed_url?: string | null }[];
  has_approved_deliverable?: boolean;
  has_client_review?: boolean;
  is_project_proven?: boolean;
}
export interface ReviewRecord {
  id: string;
  reviewer_name?: string;
  project_title?: string;
  rating: number;
  feedback?: string;
  created_at?: string;
}
export interface PassportMark {
  id: string;
  category: "skills" | "work" | "feedback";
  title: string;
  state:
    | "verified"
    | "declared"
    | "pending"
    | "expired"
    | "rejected"
    | "work"
    | "completed"
    | "feedback";
  proofMethod?: "assessment" | "portfolio_proof" | "project_proven";
  isProjectProven?: boolean;
  subtitle: string;
  detail: string;
  date?: string | null;
  score?: number;
  url?: string;
  facts: [string, string][];
}
export const normalizeSkill = (value: string) => value.trim().toLocaleLowerCase();
export function skillOverlap(required: string[], chosen: string[]) {
  const selected = new Set(chosen.map(normalizeSkill));
  const names = new Map<string, string>();
  required
    .map((s) => s.trim())
    .filter(Boolean)
    .forEach((s) => {
      if (!names.has(normalizeSkill(s))) names.set(normalizeSkill(s), s);
    });
  const unique = [...names.values()];
  return {
    matched: unique.filter((s) => selected.has(normalizeSkill(s))),
    missing: unique.filter((s) => !selected.has(normalizeSkill(s))),
  };
}
export function safeWorkUrl(value?: string) {
  if (!value) return undefined;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) ? url.href : undefined;
  } catch {
    return undefined;
  }
}
export function buildPassportMarks(
  skills: SkillRecord[],
  verifications: VerificationRecord[],
  work: WorkRecord[],
  completed: WorkRecord[],
  reviews: ReviewRecord[],
  now = Date.now(),
): PassportMark[] {
  const latest = new Map<string, VerificationRecord>();
  for (const v of verifications) {
    const key = normalizeSkill(v.skill_name);
    const previous = latest.get(key);
    if (
      !previous ||
      (Date.parse(v.submitted_at || "") || 0) > (Date.parse(previous.submitted_at || "") || 0)
    )
      latest.set(key, v);
  }

  // Track skills proven by completed GAWA contracts with approved deliverable / client review
  const contractProven = new Map<string, { projectTitle: string; company?: string; date?: string }>();
  for (const c of completed) {
    if (!c.is_project_proven || !Array.isArray(c.skills)) continue;
    for (const s of c.skills) {
      const sName = typeof s === "string" ? s : s?.name;
      if (!sName) continue;
      const key = normalizeSkill(sName);
      if (!contractProven.has(key)) {
        contractProven.set(key, {
          projectTitle: c.title,
          company: c.company,
          date: c.completed_at,
        });
      }
    }
  }

  const names = new Map<string, SkillRecord>();
  skills.forEach((s) => names.set(normalizeSkill(s.name), s));
  latest.forEach((v, k) => {
    if (!names.has(k)) names.set(k, { name: v.skill_name });
  });
  for (const c of completed) {
    if (!c.is_project_proven || !Array.isArray(c.skills)) continue;
    for (const s of c.skills) {
      const sName = typeof s === "string" ? s : s?.name;
      if (sName && !names.has(normalizeSkill(sName))) {
        names.set(normalizeSkill(sName), { name: sName });
      }
    }
  }

  const marks: PassportMark[] = [...names].map(([key, skill]) => {
    const provenByContract = contractProven.get(key);
    if (provenByContract) {
      return {
        id: `skill:${key}`,
        category: "skills",
        title: skill.name,
        state: "verified",
        proofMethod: "project_proven",
        isProjectProven: true,
        subtitle: "GAWA Project-Proven",
        detail: `Proven in real platform collaboration "${provenByContract.projectTitle}" with client approval.`,
        date: provenByContract.date,
        facts: [
          ["Source", `Completed GAWA project: ${provenByContract.projectTitle}`],
          ["Client", provenByContract.company || "Verified GAWA Business"],
          ["Proof Tier", "Project-Proven (Client Approved)"],
          ["Proficiency", skill.proficiency || "Proven in delivery"],
        ],
      };
    }

    const proof = latest.get(key);
    const expires = proof?.expires_at ? Date.parse(proof.expires_at) : undefined;
    const expired =
      proof?.status === "expired" ||
      (expires !== undefined && (!Number.isFinite(expires) || expires <= now));
    const state: PassportMark["state"] = !proof
      ? "declared"
      : expired
        ? "expired"
        : proof.status === "verified"
          ? "verified"
          : proof.status === "rejected"
            ? "rejected"
            : "pending";

    const isPortfolioProof = proof?.proof_kind === "portfolio_proof";
    const proofMethod: PassportMark["proofMethod"] =
      state === "verified" ? (isPortfolioProof ? "portfolio_proof" : "assessment") : undefined;

    const labels = {
      verified: isPortfolioProof ? "Project-Proven (Portfolio)" : "Assessment verified",
      declared: "Self-declared skill",
      expired: "Verification expired",
      rejected: isPortfolioProof ? "Proof needs revision" : "Assessment not passed",
      pending: isPortfolioProof ? "Under Admin Review" : "Awaiting verification",
    };
    return {
      id: `skill:${key}`,
      category: "skills",
      title: skill.name,
      state,
      proofMethod,
      isProjectProven: state === "verified" && isPortfolioProof,
      subtitle: labels[state],
      detail:
        state === "verified"
          ? isPortfolioProof
            ? `Backed by portfolio project "${proof?.portfolio_title || "Work Sample"}" and approved by a GAWA administrator.`
            : "This mark is backed by a verified assessment record. It represents platform skill evidence, not a professional licence."
          : state === "declared"
            ? "You listed this skill on your profile. Attach a portfolio project proof for admin approval (or complete an assessment) to earn your proven badge."
            : state === "rejected" && proof?.review_notes
              ? `Admin feedback: ${proof.review_notes}`
              : state === "pending" && isPortfolioProof
                ? `Your portfolio proof "${proof?.portfolio_title || "Work Sample"}" is currently in the admin verification queue.`
                : "This record is not a current verified credential. Check its status before sharing it as proof.",
      score: proof?.score ?? undefined,
      date: proof?.reviewed_at || proof?.submitted_at,
      url: isPortfolioProof ? safeWorkUrl(proof?.external_url || undefined) : undefined,
      facts: [
        [
          "Source",
          isPortfolioProof
            ? `Portfolio Proof: ${proof?.portfolio_title || "Submitted sample"}`
            : proof?.assessment_title || "Your skill profile",
        ],
        ["Proficiency", skill.proficiency || "Not specified"],
        ["Status", labels[state]],
        ...(proof?.review_notes ? ([["Admin note", proof.review_notes]] as [string, string][]) : []),
        ...(proof?.expires_at
          ? [
              ["Valid until", new Date(proof.expires_at).toLocaleDateString("en-PH")] as [
                string,
                string,
              ],
            ]
          : []),
      ],
    };
  });
  work.forEach((w) => {
    const skillNames = (w.skills || [])
      .map((s) => (typeof s === "string" ? s : s?.name))
      .filter(Boolean);
    const assetCount = Array.isArray(w.assets) ? w.assets.length : 0;
    marks.push({
      id: `work:${w.id}`,
      category: "work",
      title: w.title,
      state: "work",
      subtitle: skillNames.length ? `Demonstrates ${skillNames.slice(0, 2).join(", ")}` : "Portfolio evidence",
      detail:
        w.description ||
        "A work sample you added to your portfolio.",
      date: w.created_at,
      url: safeWorkUrl(w.external_url),
      facts: [
        ["Source", "Your portfolio"],
        ...(skillNames.length ? ([["Skills", skillNames.join(", ")]] as [string, string][]) : []),
        ...(assetCount > 0 ? ([["Proof files", `${assetCount} uploaded file${assetCount === 1 ? "" : "s"}`]] as [string, string][]) : []),
        ["Evidence", skillNames.length || assetCount > 0 || w.external_url ? "Portfolio proof sample" : "Self-published work sample"],
      ],
    });
  });
  completed.forEach((w) =>
    marks.push({
      id: `completed:${w.id}`,
      category: "work",
      title: w.title,
      state: "completed",
      subtitle: "Completed collaboration",
      detail:
        "A completed contract recorded on GAWA. It does not automatically certify every skill or confirm payment settlement.",
      date: w.completed_at,
      facts: [
        ["Source", "Completed contract"],
        ["Business", w.company || "Collaborator"],
      ],
    }),
  );
  reviews.forEach((r) =>
    marks.push({
      id: `review:${r.id}`,
      category: "feedback",
      title: r.project_title || "Collaboration feedback",
      state: "feedback",
      subtitle: `${r.rating}/5 from ${r.reviewer_name || "a collaborator"}`,
      detail: r.feedback || "The collaborator left a rating without written feedback.",
      date: r.created_at,
      facts: [
        ["Source", "Published collaborator review"],
        ["Reviewer", r.reviewer_name || "Collaborator"],
        ["Rating", `${r.rating} out of 5`],
      ],
    }),
  );
  return marks;
}
