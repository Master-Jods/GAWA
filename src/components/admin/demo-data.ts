export type ReviewStatus = "Pending" | "Approved" | "Changes requested" | "Rejected";
export type EvidenceFile = {
  name: string;
  kind: string;
  size: string;
  fields: [string, string][];
  url?: string;
};
export type SkillReview = {
  id: string;
  name: string;
  initials: string;
  skill: string;
  category: string;
  submitted: string;
  score: number;
  correct: number;
  total: number;
  duration: string;
  status: ReviewStatus;
  note?: string;
  sections: { label: string; score: number }[];
  answers: { question: string; answer: string; expected: string; correct: boolean }[];
};
export type BusinessReview = {
  id: string;
  name: string;
  initials: string;
  owner: string;
  type: string;
  submitted: string;
  status: ReviewStatus;
  note?: string;
  address: string;
  email: string;
  files: EvidenceFile[];
};
export type Ticket = {
  id: string;
  name: string;
  initials: string;
  role: "Talent" | "Business";
  subject: string;
  category: string;
  priority: "Normal" | "High";
  status: "Open" | "In progress" | "Resolved";
  assigned: boolean;
  messages: { author: string; body: string; internal?: boolean }[];
};
export type ReviewEvent = {
  id: string;
  subject: string;
  action: string;
  detail: string;
  time: string;
};
export const demoSkills: SkillReview[] = [
  {
    id: "SK-1042",
    name: "Mika Reyes",
    initials: "MR",
    skill: "React Development",
    category: "Development",
    submitted: "Dec 3, 2026 · 9:40 AM",
    score: 92,
    correct: 23,
    total: 25,
    duration: "18 min",
    status: "Pending",
    sections: [
      { label: "Components & JSX", score: 100 },
      { label: "State & hooks", score: 90 },
      { label: "Accessibility", score: 80 },
    ],
    answers: [
      {
        question: "How should related component state be updated?",
        answer: "Use a functional state update when the next value depends on the previous value.",
        expected: "A functional update avoids relying on a stale state value.",
        correct: true,
      },
      {
        question: "What makes a clickable element keyboard accessible?",
        answer: "Add a click handler to a div.",
        expected: "Prefer a native button with keyboard behavior and an accessible name.",
        correct: false,
      },
    ],
  },
  {
    id: "SK-1041",
    name: "Paolo Santos",
    initials: "PS",
    skill: "UI / UX Design",
    category: "Design",
    submitted: "Dec 3, 2026 · 9:15 AM",
    score: 88,
    correct: 22,
    total: 25,
    duration: "22 min",
    status: "Pending",
    sections: [
      { label: "Design foundations", score: 100 },
      { label: "Prototyping", score: 80 },
      { label: "User research", score: 85 },
    ],
    answers: [
      {
        question: "What should a usability test measure?",
        answer: "Whether representative users can complete realistic tasks.",
        expected: "Observe task success, friction, and user feedback.",
        correct: true,
      },
    ],
  },
  {
    id: "SK-1040",
    name: "Andrea Cruz",
    initials: "AC",
    skill: "Content Writing",
    category: "Marketing",
    submitted: "Dec 2, 2026 · 3:20 PM",
    score: 68,
    correct: 17,
    total: 25,
    duration: "16 min",
    status: "Pending",
    sections: [
      { label: "Clarity", score: 80 },
      { label: "Structure", score: 60 },
      { label: "Audience & tone", score: 65 },
    ],
    answers: [
      {
        question: "How do you adapt a technical explanation for a new audience?",
        answer: "Keep the original jargon for precision.",
        expected: "Use familiar terms and explain necessary technical concepts.",
        correct: false,
      },
    ],
  },
  {
    id: "SK-1038",
    name: "Luis Mendoza",
    initials: "LM",
    skill: "Graphic Design",
    category: "Design",
    submitted: "Dec 2, 2026 · 11:10 AM",
    score: 96,
    correct: 24,
    total: 25,
    duration: "20 min",
    status: "Approved",
    note: "Assessment reviewed; competency evidence is sufficient.",
    sections: [
      { label: "Typography", score: 100 },
      { label: "Layout", score: 90 },
      { label: "Visual hierarchy", score: 100 },
    ],
    answers: [
      {
        question: "What establishes visual hierarchy?",
        answer: "Intentional contrast, size, spacing and placement.",
        expected: "Use visual relationships to guide attention.",
        correct: true,
      },
    ],
  },
];
const file = (name: string, kind: string, company: string): EvidenceFile => ({
  name,
  kind,
  size: "240 KB",
  fields: [
    ["Document", "Illustrative sample — not an actual uploaded file"],
    ["Registered name", company],
    ["Registration reference", "DEMO-2026-0142"],
    ["Purpose", "Business verification interface preview"],
  ],
});
export const demoBusinesses: BusinessReview[] = [
  {
    id: "BV-0208",
    name: "SariSari Studio",
    initials: "SS",
    owner: "Isabel Garcia",
    type: "Sole proprietorship",
    submitted: "Dec 3, 2026 · 8:55 AM",
    status: "Pending",
    address: "Quezon City, Metro Manila",
    email: "isabel@example.com",
    files: [
      file("DTI-registration.pdf", "Business registration", "SariSari Studio"),
      file("business-permit.pdf", "Business permit", "SariSari Studio"),
      file("owner-identification.pdf", "Owner identification", "Isabel Garcia"),
    ],
  },
  {
    id: "BV-0207",
    name: "Alaga Health",
    initials: "AH",
    owner: "Carlo Lim",
    type: "Corporation",
    submitted: "Dec 2, 2026 · 4:30 PM",
    status: "Pending",
    address: "Makati City, Metro Manila",
    email: "carlo@example.com",
    files: [
      file("SEC-registration.pdf", "Business registration", "Alaga Health"),
      file("business-permit.pdf", "Business permit", "Alaga Health"),
    ],
  },
  {
    id: "BV-0206",
    name: "Likha Print Co.",
    initials: "LP",
    owner: "Bea Torres",
    type: "Sole proprietorship",
    submitted: "Dec 2, 2026 · 1:45 PM",
    status: "Changes requested",
    note: "Please provide a readable copy of the current business permit.",
    address: "Pasig City, Metro Manila",
    email: "bea@example.com",
    files: [file("registration.pdf", "Business registration", "Likha Print Co.")],
  },
];
export const demoTickets: Ticket[] = [
  {
    id: "TK-0312",
    name: "Mika Reyes",
    initials: "MR",
    role: "Talent",
    subject: "When will my React skill appear?",
    category: "Skill verification",
    priority: "Normal",
    status: "Open",
    assigned: false,
    messages: [
      {
        author: "Mika Reyes",
        body: "I completed my React assessment. Can you check why it is not visible in my Skill Passport yet?",
      },
    ],
  },
  {
    id: "TK-0311",
    name: "Isabel Garcia",
    initials: "IG",
    role: "Business",
    subject: "Need help with document requirements",
    category: "Business verification",
    priority: "High",
    status: "Open",
    assigned: false,
    messages: [
      {
        author: "Isabel Garcia",
        body: "I uploaded our registration and permit. What additional documents are needed for verification?",
      },
    ],
  },
  {
    id: "TK-0310",
    name: "Paolo Santos",
    initials: "PS",
    role: "Talent",
    subject: "Unable to access my account",
    category: "Account access",
    priority: "High",
    status: "In progress",
    assigned: true,
    messages: [
      { author: "Paolo Santos", body: "I changed my phone and need help with my authenticator." },
      {
        author: "You · Support",
        body: "Please follow the recovery process. Never send us your password or authenticator codes.",
      },
    ],
  },
  {
    id: "TK-0308",
    name: "Carlo Lim",
    initials: "CL",
    role: "Business",
    subject: "How do I update a project brief?",
    category: "Projects",
    priority: "Normal",
    status: "Resolved",
    assigned: true,
    messages: [
      { author: "Carlo Lim", body: "Where can I edit the requirements for an existing project?" },
      {
        author: "You · Support",
        body: "Open the project from your workspace and select the edit option.",
      },
    ],
  },
];
