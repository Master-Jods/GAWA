# Admin review interface

## Preview and scope

Run `corepack pnpm dev`, then open `http://localhost:3000/admin-preview`.
This public preview contains **fictional, bundled sample data only**. It does not expose live admin information. The preview is marked noindex. Existing authenticated admin accounts can open **Review Desk Preview** in their existing workspace, behind the existing login/MFA/role flow. Tabs within that preview expose each sample-data page.

This is a **frontend implementation only**. New pages do not call APIs, query the database, publish skills, grant business verification, access uploaded files, or send support messages. Local decisions disappear on refresh/unmount. After merging Joshua-Business-Side, all live admin pages (including overview, skill reviews, business reviews and support tickets) retain Joshua’s existing behavior and wiring. The sample-data review desk lives separately under **Review Desk Preview** and `/admin-preview`; it does not replace the live queues.

## Interface map

| Admin section | Available UI | Future integration responsibility |
| --- | --- | --- |
| Platform Overview | Derived queue counts, pending submissions, active tickets, proof-path overview | Load real queues; compute accurate counts from authorized records |
| Skill Verifications | Search/status filter, exam score, time, section breakdown, selected answer evidence, approve/request changes/reject with review reason | Load complete assessment evidence; enforce admin review before verified passport publication |
| Business Verifications | Search/status filter, owner/contact/location, file selector and illustrative document viewer, review decisions | Load business application and privately authorized document previews; enforce decision workflow |
| Support Tickets | Search, talent/business filter, priority/status, conversation, assign to self, sample replies and internal notes | Load requests from both workspaces, persist assignment/status, deliver replies, restrict internal notes to staff |
| Review History | Review reasons and ticket actions recorded in local state | Persist immutable actor/time/action history server-side |

## Files and boundaries

- `src/components/admin/AdminConsole.tsx`: shared review UI with a controlled `page` and `onNavigate`; `AdminPreview` adds a standalone navigation shell.
- `src/components/admin/demo-data.ts`: explicit TypeScript shapes and fictional fixtures. Replace fixtures with real adapters when wiring; no schema is implied by these UI types.
- `src/components/admin/admin.css`: scoped styles; fixed desktop navigation, responsive mobile menu, accessible native dialogs, reduced-motion support.
- `src/app/admin-preview/page.tsx`: sample-data route, no login required.
- `src/App.tsx`: retains Joshua’s live admin navigation and adds Review Desk Preview for the shared demo console. No changes to talent/business flows from this admin interface.

## Behavior to preserve during wiring

1. A completed exam is evidence, not an automatically verified skill. Only an authorized, successful admin approval should make the skill verified in the passport. The UI currently makes **no** publication call. The sample breakdown/answers are selected examples, not a full exam dataset.
2. Requests for changes and rejection require a reason. Save the decision and notes with the reviewer, record ID, timestamp and previous state. Prevent duplicate/conflicting decisions on the server.
3. Document contents shown here are generated text samples, **not** uploaded PDFs or IDs. Implement private document storage, authorization and expiring view links before loading real files. Never place actual identity files on the public preview route.
4. Tickets distinguish public support replies from internal staff notes. Enforce that distinction server-side as well as in the UI. Resolved tickets can be reopened via the status control.
5. Counts update from local decisions, not fixed metrics. These are sample queue indicators, not production analytics or a completed analytics backend.
6. Retain server-side admin authorization on every real operation. The existing login/MFA gate is not authorization for a future standalone API.
7. Keep the demo route sample-only (or remove it before rollout); do not point this unauthenticated route at live admin adapters. Do not infer verification policies, passing scores or mandatory documents from the sample fixtures.

Joshua’s branch already supplies the business-side uploader, support center and related backend changes. Those files are preserved in this merge. Wiring the new review-desk UI to those APIs remains separate future work. No database migration is applied by the merge.
