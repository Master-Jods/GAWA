# GAWA — Developer Changes & Handoff Log

This file records local changes made in the workspace so teammates can easily see what changed, why, and how to test—even when the author is unavailable.

> Note: `docs/PROJECT_HANDOFF.md` is maintained by the team as the main project handoff guide; this file tracks incremental changes separately to avoid merge conflicts.

---

## 2026-11-19 21:50 — Initial Environment Setup & Automation
- **Summary**: Cloned repository, switched to `Yap` branch, configured `.env` with Supabase credentials, installed dependencies (`npm install`), and started the Next.js dev server (`http://localhost:3000`). Added local automation for zero-token `origin/Yap` syncing and automatic change logging.
- **Files Created (Local / Excluded from Git)**:
  - `.env` (gitignored)
  - `scripts/sync-yap.ps1` (auto-fetches & pulls `origin/Yap`)
  - `.agents/hooks.json` (`SessionStart` hook running `sync-yap.ps1`)
  - `GEMINI.md` (workspace rule enforcing automatic updates to this log)
- **Notes**: Run `npm run dev` to start the local server on `http://localhost:3000`.


## 2026-11-19 22:30 — Core Features Wiring, Skill Passport, Real Assessments, Admin Console & Readability/Layout Polish
- **Summary**:
  - Seeded and activated 6 real skill assessments with 5 practical questions each (30 questions total) in Supabase (`verification_assessments` + `verification_questions`), replacing the hardcoded 92% prototype quiz.
  - Built the unified **Portfolio & Skill Passport** (`Portfolio`) combining verified assessment badges, self-reported skill management (`add_talent_skill` / `remove_talent_skill`), proof-of-work samples, completed GAWA projects, and published client reviews.
  - Wired **Skill Assessment & Verification** (`Verification`) to `/api/verification` with real server-side grading, progress tracking, Previous/Next question navigation, and result feedback.
  - Wired **Admin & Moderation** (`AdminOverview` & `AdminManagementView`) to `/api/admin` with live approve/reject/suspend/activate/feature/hide/resolve actions, audit activity, and real community breakdown bars.
  - Fixed `talent_skills.proficiency` constraint bug (`"advanced"` instead of `"verified"`) and removed the hardcoded `85%` fallback match score in `src/lib/api/projects.ts`.
  - Enlarged fonts, form inputs, buttons, and stat cards, and eliminated dead whitespace on Auth, Dashboard Overview, Settings, and Admin screens in plain, accessible English.
- **Files Modified / Created**:
  - `supabase/migrations/202611190002_seed_verification_questions.sql` (applied to live project `hzualfogqsplrvhhzrnv`)
  - `src/app/api/verification/route.ts`
  - `src/app/api/admin/route.ts`
  - `src/app/api/overview/route.ts`
  - `src/lib/api/projects.ts`
  - `src/App.tsx`
  - `src/index.css`
- **Setup / Testing Notes**:
  - Migration `seed_verification_questions` is already applied to the live Supabase database (`hzualfogqsplrvhhzrnv`).
  - Run `npm run dev` and test Talent Overview, My Portfolio (Skill Passport), Skill Verification, Settings, and Admin Console on `http://localhost:3000`.


## 2026-11-19 22:58 — Full-App High-Readability Scale, Zero-Deadspace Polish & Complete Core Feature Controls
- **Summary**:
  - Added Edit Listing (`PATCH /api/listings`) and Close/Reopen controls in Business `My Projects`, category filter in `Explore Projects`, `Reject` applicant action in `ApplicantBoard`, and real computed charts/monthly application bars in `BusinessOverview` and `Analytics`.
  - Applied full-app high-readability ("zoomed-in") typography and zero-deadspace layout overrides in `src/index.css` across Landing, Auth (framed card on soft tinted background), Onboarding, Sidebar (`276px`), Topbar, Dashboard Overview, Marketplace, Project Detail, Messages, Portfolio & Skill Passport, Skill Verification, Settings, and Admin Console.
- **Files Modified**:
  - `src/App.tsx`
  - `src/index.css`
- **Setup / Testing Notes**:
  - Restart `npm run dev` and refresh `http://localhost:3000` to view all enlarged typography, full-width layouts, and new core controls.


## 2026-11-19 23:06 — Above-the-Fold 100vh Compact Dashboard & Tab Fit
- **Summary**:
  - Restructured `TalentOverview` into two explicit vertical column containers (`.dash-col-main` and `.dash-col-side`) and placed **Verified skill badges** at the very top right above **Recent updates**, removing the old `.activity-panel { grid-row: 1/3 }` + `.skills-panel { grid-row: 3 }` rule that caused the blank vertical gap and pushed badges below the fold.
  - Tightened vertical paddings and spacing across Overview, Explore Projects, Skill Passport, Skill Verification (3×2 grid), Messages (`calc(100vh - 96px)`), and Settings so primary content fits cleanly inside one desktop viewport without vertical scrolling while preserving large readable fonts.
- **Files Modified**:
  - `src/App.tsx`
  - `src/index.css`


## 2026-12-03 02:25 — Fix Login / AuthenticatorGate Race Condition
- **Summary**: Fixed a race condition in `src/lib/auth/AuthContext.tsx` where `onAuthStateChange` exposed `user` immediately during `signInWithPassword` before `signIn()` checked `account_statuses` and `expectedRole`, causing `AuthenticatorGate` to flash for ~0.5s and then sign out / lose the error message when a role mismatch occurred.
- **Files Modified**:
  - `src/lib/auth/AuthContext.tsx`
- **Testing Notes**: Logging in on the wrong role tab now stays on the login screen and displays `"Please use the <role> login tab for this account."` without flashing the Authenticator screen.


## 2026-12-03 02:48 — Business Verification (PH Documents) & Help/Support Center
- **Summary**:
  - Extended `public.business_verifications` (`business_type`, `registration_number`, `tin_number`, `official_email`, `website_url`, `documents`) and created `public.support_tickets` with RLS in Supabase (`202612030001_business_verification_and_support.sql`).
  - Added `/api/business/verification` (`GET`/`POST`) with magic-byte validated PDF/JPG/PNG/WebP uploads into the private `gawa-verification-evidence` bucket and 1-hour signed download URLs for Philippine business docs: DTI/SEC/CDA Certificate, BIR Form 2303, Mayor's/Business Permit or Barangay Clearance, and Authorized Representative Government ID.
  - Added `/api/support` (`GET`/`POST`/`PATCH`) for submitting and managing support tickets, plus admin `verify_business` review and signed evidence links in `/api/admin`.
  - Built `BusinessVerificationPanel` inside Business `Settings → Business Verification` (plus a status shortcut in `BusinessOverview`), `HelpSupportCenter` (searchable GAWA FAQs + Submit a Support Ticket + ticket history wired to the sidebar `"Get support"` button), and Admin review queues for **Business Verifications** and **Support Tickets**.
- **Files Modified / Created**:
  - `supabase/migrations/202612030001_business_verification_and_support.sql` (applied to live DB)
  - `src/app/api/business/verification/route.ts`
  - `src/app/api/support/route.ts`
  - `src/app/api/admin/route.ts`
  - `src/lib/api/projects.ts`
  - `src/components/gawa/BusinessVerificationPanel.tsx`
  - `src/components/gawa/HelpSupportCenter.tsx`
  - `src/App.tsx`


## 2026-12-03 03:04 — Business Verification Alignment & Guided Login/Overview Reminder
- **Summary**:
  - Fixed `.settings-form` label/select vertical stacking and `.settings-nav` single-line left alignment in `src/index.css` so `Business structure` aligns cleanly with `DTI / SEC / CDA Registration Number`, `BIR TIN`, and `Official company email`, and fixed status badge classes (`badge-green`, `badge-amber`, `badge-red`, `badge-blue`).
  - Added a guided **Verify Your Business** reminder modal in `BusinessApp` (shown on login/visit until verified, with `"Verify business now"` and `"Remind me next time"` per session) plus a persistent verification progress banner (`.biz-verif-callout`) on `BusinessOverview`.
- **Files Modified**:
  - `src/index.css`
  - `src/components/gawa/BusinessVerificationPanel.tsx`
  - `src/components/gawa/HelpSupportCenter.tsx`
  - `src/App.tsx`


## 2026-12-03 03:12 — MSME & Startup Fast-Track Business Verification
- **Summary**:
  - Updated `/api/business/verification`, `BusinessVerificationPanel`, `HelpSupportCenter`, and the `BusinessApp` verification reminder so MSMEs and early-stage startups do **not** get blocked by requiring all 4 corporate files.
  - Now businesses only need **1 Authorized Representative Government ID** + **any 1 Proof of Business** (DTI/SEC/CDA Certificate, Barangay/Mayor's Permit, BIR 2303, or—for `micro_startup`—an active business website/Facebook page link). BIR Form 2303 and Mayor's Permit are marked optional for MSMEs.
- **Files Modified**:
  - `src/app/api/business/verification/route.ts`
  - `src/components/gawa/BusinessVerificationPanel.tsx`
  - `src/components/gawa/HelpSupportCenter.tsx`
  - `src/App.tsx`


## 2026-12-03 03:19 — Fix File Input Visibility & Button Labels in Settings
- **Summary**: Scoped `.settings-form .form-grid label` and excluded `input[type="file"]` from `.settings-form input` in `src/index.css` so native `Choose File` inputs stay hidden behind GAWA's styled upload buttons (`Upload banner`, `Change photo`, avatar camera trigger, and Verification document uploaders).
- **Files Modified**:
  - `src/index.css`


## 2026-12-03 03:22 — Fix Upload Banner/Avatar Icon Visibility & Seed Realistic Project Postings
- **Summary**:
  - Fixed `label.banner-upload-btn` and `label.avatar-edit-trigger` text and icon colors (`#ffffff !important`) in `src/index.css` so `"Upload banner"` and the avatar camera button icon render visibly against the dark navy background.
  - Upgraded the 4 existing placeholder listings (`Mobile Development`, `Full stack vibe coder`, `Testing`, `UI/UX`) and added 4 new realistic Philippine project briefs across all 5 categories with concrete objectives, deliverables, realistic PHP budgets (`₱9,500`–`₱32,000`), and linked `project_required_skills`.
- **Files Modified / Created**:
  - `src/index.css`
  - `supabase/migrations/202612030002_realistic_project_listings.sql` (applied to live DB)


## 2026-12-03 03:33 — QA Fixes: Business Listing UI, Contracts API 500 Fix & Load Optimization
- **Summary**:
  - **Fixed `GET /api/contracts` HTTP `500` error**: PostgREST rejected `project.business_id` inside top-level `.or(...)` in `src/app/api/contracts/route.ts`. Business contracts are now resolved by fetching owned `project_listings` IDs first and filtering with `project_id.in.(...)`.
  - **Removed Talent-only UI from Business views**: Added `businessView` to `ProjectCard` (hiding `% skill match` and the heart save button on Business `My Projects`, showing listing `Published`/`Draft`/`Closed` status and category instead) and updated `ProjectDetail` when `readOnly` is true to replace `"Your skill match: 0% excellent"` and the Talent `"You're a great fit"` card with a Business `Listing status` & `Listing summary` panel. Fixed singular/plural grammar (`1 applicant` / `N applicants`).
  - **Improved grid spacing & alignment**: Widened `.project-grid` minimum column width to `350px` and added `.biz-listing-col` flex alignment in `src/index.css` so Business listing cards and their bottom `Edit listing` / `Close listing` buttons align cleanly.
  - **Eliminated redundant tab-switch refetches & unnecessary RPCs**: Added a 30-second staleness guard (`skipIfFresh`) in `TalentApp`, `BusinessApp`, and `AdminApp` so switching sidebar tabs no longer re-fetches all endpoints on every click (mutations still force immediate refresh), scoped `Shell` notification fetch to `[authUser?.id]`, and skipped `project_skill_match` RPC calls in `fetchPublicProjects` for non-talent/unauthenticated sessions while running remaining RPCs in `Promise.all`.
- **Files Modified**:
  - `src/app/api/contracts/route.ts`
  - `src/lib/api/projects.ts`
  - `src/App.tsx`
  - `src/index.css`
