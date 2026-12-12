# LINE Business OS — Current Task

Canonical current-state file per `documentation-and-decision-hierarchy.md` §2
and `docs/ai/oaes-project-profile.md` "Context continuity". It states only the
**current verified stage, active constraints, and the next gate**. It is not a
changelog and not a mission log.

**Size rule (Founder-approved 2026-09-19): keep this file under ~250 lines**
so a fresh session reads it in a single call. When a mission closes, do NOT
append a new dated pointer block. Instead:

1. put the mission's full detail in its own handoff or completion report
   under `docs/ai/` (templates in `docs/ai/templates/`);
2. replace §5 below with the new current stage and next gate;
3. record anything left open in `docs/operations/deferred-debt-register.md`
   (Operating Model §19), not in this file;
4. if the previous §5 holds detail worth keeping, move it verbatim into
   `docs/ai/history/`.

History lives in `docs/ai/history/` and git, never here.

## 1. Governance state

- `docs/ai/ORUWA_AI_ENGINEERING_OPERATING_MODEL.md` is the canonical
  definition of how a Claude Code session runs a mission here (autonomy
  boundaries, evidence discipline, mission/handoff/completion-report formats).
- **ORUWA AI Governance Consolidation** — complete across phases:
  - Phase 1 (read-only audit) — complete:
    `docs/ai/ORUWA_AI_GOVERNANCE_CONSOLIDATION_AUDIT.md`.
  - Phase 2A (approval-authority reconciliation between
    `oaes-project-profile.md`/`oruwa-engineering-principles-and-governance.md`
    §7.5 and the Operating Model) — complete, merged via PR #236.
  - Phase 2B (unique-information consolidation — migrated still-valid content
    out of `docs/project/*` and the stale `docs/ai/` standing docs into
    `docs/ai/current-task.md`, `docs/ai/review-checklists.md`, and
    `docs/operations/risk-register.md`) — complete, merged via PR #237.
  - Phase 2C (deletion of the superseded governance/state/history files
    Phase 2B marked SAFE_TO_DELETE, plus §4–6 of `docs/AI_PLAYBOOK.md`
    migrated to `docs/architecture/frontend-engineering-standards.md`) —
    complete, merged via PR #238.
- `docs/project/*`, `scripts/project-handoff.ps1`, `docs/ai/project-context.md`,
  `docs/ai/agent-roles.md`, `docs/ai/oaes-integration-acceptance-report.md`,
  have been deleted (Phase 2C, 2026-08-15). Their
  still-valid content survives in `docs/ai/current-task.md` (this file),
  `docs/ai/review-checklists.md`, `docs/operations/risk-register.md`, and
  `docs/architecture/frontend-engineering-standards.md`. `docs/ai/current-task.md`
  is the single canonical mission-state mechanism going forward. Do not
  recreate any of the deleted files under new names. `docs/AI_PLAYBOOK.md`
  remains tracked but is non-canonical and superseded/migrated; do not use it
  as current mission or route authority.
- **2026-09-19 governance update** (docs-only): Operating Model v1.9.0 adds
  the role model for the ChatGPT brief author and specialized reviewers
  (§2, §12, §13), brief intake / Prompt Review (§18), and the coverage matrix
  plus deferral discipline (§19); `docs/operations/deferred-debt-register.md`
  is the single register of open deferrals; this file was reduced from 2240
  lines to a current-state document, its old content archived verbatim in
  `docs/ai/history/`.

## 2. Cafe product state

Cafe Package v2.0 remains frozen (bug/security/accessibility/localization
fixes and bounded release polish only; new features require a new Product
Review). **Cafe Package v2.1 is CLOSED** (bounded F1/F2 closure with Final
Founder Acceptance 2026-08-16, then a broader **Founder Acceptance = PASS on
2026-08-26**, `docs/ai/CAFE_V2_1_FOUNDER_ACCEPTANCE_CLOSURE_2026-08-26.md`).
This is not a Commercial Release; production remains separately gated and was
not enabled.

**Cafe v2.2: all five planned Work Packages are CLOSED, but v2.2 itself is
NOT declared CLOSED.** Nothing below authorizes new work by itself.

| Package | Status | PR / migration | Detail |
|---|---|---|---|
| WP1 Operations | CLOSED 2026-09-10, accepted with explicit MVP limitations | WP1-A `0099`–`0105` (PRs #462–#465); G1 fix `0116` (#513) | `CAFE_V2_2_WP1_OPERATIONS_FINAL_BOUNDED_ACCEPTANCE_2026-09-08.md`, `SESSION_HANDOFF_2026-09-10.md` |
| Design System v1 + Operations pilot | DONE 2026-09-11 | #516 | `SESSION_HANDOFF_2026-09-11.md` |
| WP2 Issues & Handover | CLOSED 2026-09-12 | #517, `0117`/`0118` | `SESSION_HANDOFF_2026-09-12.md` |
| WP3 Owner Weekly Review | CLOSED 2026-09-14 | #518–#522, `0119` | `SESSION_HANDOFF_2026-09-14.md` |
| WP4 Purchasing v2 | CLOSED 2026-09-15 | #524, `0120` | `SESSION_HANDOFF_2026-09-15.md` |
| WP5 Recipe Intelligence Lite | CLOSED 2026-09-17 | #525/#526, `0121` | `CAFE_V2_2_WP5_RECIPE_INTELLIGENCE_HANDOFF_2026-09-17.md` |
| Mission 8 Bounded Quality Sweep | CLOSED 2026-09-18 (predates the coverage rule; its untested dimensions were registered as DEBT-006 to DEBT-009, DEBT-042; DEBT-006 to DEBT-008 were closed by the 2026-09-21 acceptance, the rest stay open) | #529 | `SESSION_HANDOFF_2026-09-18.md` |
| Mission 9 Demo Readiness | CLOSED 2026-09-18, one Founder-deferred exception (predates the coverage rule; gaps registered as DEBT-001 to DEBT-005, DEBT-009, DEBT-042) | #531, #532 | `SESSION_HANDOFF_2026-09-18-MISSION9.md` |
| Full Integrated Acceptance (Phase 4) | CLOSED WITH GAPS 2026-09-21 (NOT TESTED: DEBT-049, DEBT-042, DEBT-009, DEBT-057, DEBT-060; Definition of Done item 4 not met: open class A findings DEBT-050 to DEBT-053, DEBT-061) | #536, #537 | `CAFE_V2_2_FULL_INTEGRATED_ACCEPTANCE_REPORT_2026-09-21.md`, `SESSION_HANDOFF_2026-09-21.md` |

Verified baseline (directory listing, git, test runs and a read-only
`supabase migration list` on 2026-09-21):

- Base branch: `dev`. Local migrations extend through `0121`; pgTAP test files
  through `0062`. Last recorded `apps/web` suite result: 1354/1354 (Full Integrated
  Acceptance, 2026-09-21; local pgTAP 60 files / 1475 tests, failing set =
  DEBT-037 baseline only). Migrations `0000`–`0121` are applied to Cloud DEV (VERIFIED
  2026-09-21, read-only `supabase migration list`, Remote column).
- v2.0 authenticated acceptance: `docs/product/cafe-package-v2-acceptance-report.md`.
  v2.1 evidence of record: `docs/product/cafe-package-v2-1-acceptance-report.md`,
  `docs/product/cafe-package-v2-1-founder-acceptance-audit.md`,
  `docs/product/cafe-package-v2-1-final-live-founder-acceptance.md` (2026-08-10,
  stale/superseded), `docs/ai/ORUWA_CAFE_V2_1_WHOLE_PRODUCT_INTEGRITY_GATE.md`,
  and the closing record
  `docs/product/cafe-package-v2-1-final-founder-acceptance-2026-08-16.md`. Do
  not reuse v2.0 PASS results as proof of changed surfaces.
- Production remains separately gated and was not enabled.

### 2.1 Canonical Staff surface (settled)

`(protected)/dashboard/workforce/**` ("Surface B") is the canonical Cafe
Staff/Manager product surface — Founder decision, PR #228 (2026-08-14),
ratified with no contradicting evidence by
`docs/ai/CAFE_V2_1_STAFF_SURFACE_RECONCILIATION_AUDIT_2026-08-15.md`. The
`%5Fclient-preview/mame-to-cha/**` surface ("Surface A", preview-host-only)
remains, for now, the client-acceptance/UX-reference environment; its
long-term retain-vs-retire status is still an open Founder decision (see
§2.3). The unauthenticated `mame-to-cha/**` / `demo/cafe/**` surfaces are
intentional public marketing demos, out of scope for "real Staff product
experience."

### 2.2 Staff onboarding (proven end-to-end)

The invite → email → password-setup → `api.accept_employee_invitation`
onboarding chain is proven working for a genuine first-time hire with zero
manual Admin-API recovery, via the server-side `token_hash`/`verifyOtp`
callback fix (PR #233, merged) plus a Founder-applied Supabase Invite email
template change. Verified live end-to-end for Staff C on the `oruwa-cafe`
reference tenant (`docs/ai/ORUWA_CAFE_V2_1_REFERENCE_TENANT_REPORT_2026-08-14.md`
§33, `docs/ai/CAFE_V2_1_STAFF_SURFACE_RECONCILIATION_HANDOFF_2026-08-15.md`
§3). Do not reopen this result without new contradicting evidence.

### 2.3 Cafe v2.1 Whole-Product Gate and closure (summary)

The Whole-Product Integrity Gate (after PR #240) found P0 = 0, P1 = 2; the
two P1s (F1 Add/Edit Staff modal and F2 Shift Cell Editor were English-only)
were fixed in PR #241, verified live on Preview, and v2.1 closed on that
basis. Its remaining P2/P3 findings are durable deferred debt: open ones are
tracked in `docs/operations/deferred-debt-register.md`. Full verbatim text:
`docs/ai/history/current-task-cafe-v2-1-closure-and-launch-readiness.md`.

### 2.4 Cafe Commercial Launch Readiness (summary)

"Cafe v2.1 CLOSED" is a bounded, code-scoped claim, not "ready to sell"
(Founder decision 2026-08-16). A higher gate, **Cafe Commercial Launch
Readiness**, bundles Cafe-specific work with platform-wide work (Platform
Foundation) and must pass before Cafe is treated as launch-ready. Its step 1
(IA/visual reconciliation, mechanical hardening) completed 2026-08-16. The
old step ordering in the archived text is superseded by
`docs/strategy/oruwa-master-roadmap.md` (Cafe v2.2 before Platform Foundation
reconciliation); the remaining steps and their current status live in that
roadmap and `docs/project/master-state.md`, not here. Full verbatim text:
`docs/ai/history/current-task-cafe-v2-1-closure-and-launch-readiness.md`.

## 3. Founder decisions in force (not fully restated elsewhere)

Staff identity/auth architecture (`docs/ai/STAFF_AUTH_PROVISIONING_HANDOFF_2026-08-13.md`
§3; the identity-shape invariants are also enforced in schema by migrations
`0062`–`0064`):

- One Auth user → at most one `workforce.employees` row **per tenant**
  (`unique (tenant_id, user_id) where user_id is not null`); the same person
  may be an employee in a different tenant.
- An employee's contact email may double as their invite/login email
  initially; changing the employee's contact email later must never silently
  mutate their Supabase Auth login email.
- For an invite to an email that already belongs to an existing Supabase Auth
  user, no new email is sent — the person accepts via the in-app
  `PendingInvitationBanner` on their next authenticated session. This is a
  deliberate architecture choice, not a gap (it does not, however, cover a
  first-time hire stuck mid-onboarding — see Defect C in the Whole-Product
  Gate §21).
- No LINE Login in the Staff-auth-provisioning scope.

Product/business (originally recorded in the now-deleted `docs/project/03_DECISIONS.md`;
Founder-provided, evidence still pending — carried forward here as still-open
constraints, not yet formal ADRs):

- Platform subscription billing and merchant payments are treated as separate
  domains; do not mix SaaS entitlement with customer commerce without a
  formal source.
- Do not make a public "one-hour onboarding" commercial claim before a
  successful rehearsal.
- Cafe v2.2 scope selection prioritizes purchase probability and onboarding
  impact; no heavy ERP-style scope.

## 4. Safety boundaries

See `CLAUDE.md`'s four highest-risk constraints and
`docs/ai/ORUWA_AI_ENGINEERING_OPERATING_MODEL.md` §8–§9 for the full,
canonical approval-boundary rules. Restated only as a pointer, not
duplicated here.

## 5. Current stage and exact next gate

**As of 2026-11-02** (checked against git; see `git log -1` on `dev`):

- **2026-10-10..12:** account screens (#568–#572: sign-in JA/EN, forgot/
  reset password, invalid-link, 404/error, `/account`); Copy Audit A-01..A-08;
  29 allergens (#576, 0124; native/legal string review open, DEBT-053/089);
  **Stage 2 / DEBT-074 CLOSED** (#577, 0125 + `auto-schedule-monthly`).
- **Operating model (Founder, 2026-10-12): CTO authority** (Operating Model
  §9): the Lead decides all development incl. `dev` merges and Cloud DEV;
  Founder gates = production (deploy/DB/env/`main`) + real-customer messages.
- **Founder Technical Freeze: APPROVED** (2026-09-23).
- **Founder Acceptance (Mission 11) is IN PROGRESS.** QA1/QA2 closed;
  full functional QA of every block except LINE done by the Lead on
  2026-10-07 (`docs/ai/SESSION_HANDOFF_2026-10-07.md`); the Founder now runs
  QA3 from `docs/ai/FOUNDER_QA3_CHECKLIST_2026-10-08.md`.
- **Shift Preferences recovery + real email reminder: CLOSED** (#557–#559;
  real Resend delivery verified 2026-10-08, DEBT-073 closed).
- **2026-10-14:** the Lead ran most of QA3 live (results in the checklist
  artifact, see the 2026-10-14 handoff) and fixed: Inventory ••• /
  photo viewer in Radix popups + dropdown z-order (#579, #580), exchange
  replacement conflicts (#581, #582), auto-schedule weekly labour limits
  40 h / 5 days (#583, 0126 on Cloud DEV).
- **2026-10-15..17:** Lead QA3 finished for every Lead-testable item; fixes
  #584, #586, #587, #591 merged and live-verified. **Vercel CPU alert
  fixed** (#588, shared `useVisiblePolling`) and **live updates moved to
  push** — Supabase Realtime change signals (#589, **0127 on Cloud DEV**,
  DEBT-095 closed). **Scale and cost rules** (Founder 2026-10-17, #590):
  300+ tenants, no polling, Vercel Pro from the first paying client,
  Supabase Pro after the 5th (DEBT-096..098). Founder asked for: reporter
  name on Issues/Handover, standard HACCP ranges in presets.
- **2026-10-18:** small batch done — reporter name on Issues/Handover (#595,
  **0128 on Cloud DEV**, DEBT-075 closed), HACCP preset default ranges from
  MHLW (#594; install path for new tenants = DEBT-100). **QA4 prep done**
  (#596): scenario `docs/ai/QA4_SCENARIO_2026-10-18.md`; past-month seed
  applied to `oruwa-cafe` (2026-09-21..10-17, verify 16/16, open missed
  198 → 8); emulated mobile Realtime reconnect verified (push ≈ 2 s after a
  45 s offline). Stage 4B architecture plan:
  `docs/architecture/tenant-provisioning-plan-2026-10-18.md`.
- **2026-10-19:** platform/modules/packages model approved (#599); **P1 packages live** (#600, **0129 on Cloud DEV**); Mame To Cha + smoke tenants archived on Cloud DEV (R0a). In flight: R0b code removal (branch chore/r0b-remove-mame-to-cha), P3 WIP (branch feat/p3-purchases-recipes-modules, not verified).
- **2026-10-20:** P3–P7 + 4B-1/4B-2 (0130–0134) and **4B-3** (#617, 0135, `provision-tenant` deployed) on Cloud DEV; **new client in ≈70 s proven live**; font self-hosted (#616); HACCP −15 °C step done.
- **2026-10-21:** QA4 fixes merged and live-verified on preview: HACCP one-sided label (#619), F3 Weekly Review attendance/lateness/out-of-range (#620, **0136 on Cloud DEV**), F11+F2 presence / off-shift clock-ins / staff report months (#621, #623), F12 lateness in the presence marker (#624), F9 awaiting delivery + cancel the rest (#622, **0137 on Cloud DEV**), monthly hour cap counts drafts (#625). QA4 §5 done; §13 cost needs dashboard access (Founder). Detail: `docs/ai/SESSION_HANDOFF_2026-10-21B.md`.
- **2026-10-24..29:** 4B-4a/4B-4b, QA accounts v2, 4C (6 tenants `qa-4c-cafe-1..6`), DEBT-097 measured (≈45 Supabase requests per Manager view), pgTAP in CI (#666). Handoffs `SESSION_HANDOFF_2026-10-24B/25/25B/29/29C.md`.
- **2026-10-30..11-02: DEBT-124 + DEBT-135 DONE** — local JWT check, `api.my_access`, `api.my_page_context` (#670, 0142–0143), `api.manager_dashboard` (#671, 0144), `api.staff_dashboard` (#673, **0145 on Cloud DEV**). PostgREST requests per view: `/manager` 35 → 4, `/staff` 21.0 → 4.0 (`pg_stat_statements` delta). Live-checked on preview: `/staff` as staffa and as a Manager, every popup. Handoff `SESSION_HANDOFF_2026-11-02.md`.
- **Next** (Founder order 2026-11-02): DEBT-128 (a) done (0146) → DEBT-136 receipts (DONE: #676 data, #678 UI, live-checked 2026-11-02) → DEBT-103 (b)(c) (DONE 2026-11-02: 0148 + 0149 on Cloud DEV; mame-to-cha purged = tombstone 4 + 9 recipe-media objects removed; smoke-tenant-a/b purged = tombstones 5, 6; 4 test users removed via `core.purge_unreferenced_users`) → DEBT-139 several locations per client (before release) → 4D → production pack. **DEBT-136 (purchase receipts) must be done before the 飲食店プラン is closed for launch.** Commercial stages 4–5 (legal drafts + site) resume with the Founder after DEBT-135.
- **Founder inputs open** (bundle; table in the roadmap doc):
  a dedicated QA mailbox the CTO can read (Founder's personal Gmail is not
  readable by the agent browser and should not be); QA4 aliases; native/
  legal review of the allergen strings. Done 2026-10-12: QA passwords
  (all four verified live), allergen decision. Supabase access token: not
  needed — the CLI is already logged in (`supabase db query --linked`
  reaches Cloud DEV via the Management API).
- **Cafe v2.2 is NOT declared CLOSED.** Production and `main` are untouched
  and separately gated.
- **2026-11-03..19: DEBT-139 L1–L3c DONE** (#688, #693/#694, #696/#697, #699; 0150–0157 + function `platform-location` on Cloud DEV; L3 / L3c live-checked at 375 px on qa-4c-cafe-1). **Founder 2026-11-19: brand renamed to MIRAWII**; release order = free work first (L4 → L5 → rename in code → 4D + site → cabinet + Stripe test mode), then purchases (domain, trademark, Vercel Pro), domain move, production pack.
- **2026-12-12 (after a pause, no new code since 11-19): release plan of record approved by the Founder** — Block 1 (L4 → L5 + DEBT-139 tails → pre-release debts → 4D demo) → Block 2 (rename to MIRAWII in code) → Block 3 (console MFA → `/owner` cabinet → Stripe test mode → sales site) → Block 4 (purchases, legal, production pack; Founder gates). ≈25 Lead days. Detail: `docs/ai/SESSION_HANDOFF_2026-12-12.md` §2.
- **2026-12-12: DEBT-139 L4 built** (branch `feat/debt-139-l4-all-stores`, web only, no migration): 「この店舗 / 全店舗」 in the Weekly Review (totals + 「店舗別」 card with active staff per store) and in the receipts tab (month spend by store / category) for a manager of 2+ open stores; DEBT-139 (g) closed for the Weekly Review. Reviews: oruwa-reviewer (P2 partial-total on a failed permission check — fixed), oruwa-ux-i18n-reviewer (P2/P3 — fixed or recorded), oruwa-db-security-reviewer PASS. Merged as #702 and live-checked on qa-4c-cafe-1 at 375 px (JA + EN, owner1 two stores; owner2 one store = no switch). Next = L5 (`docs/ai/SESSION_HANDOFF_2026-12-12B.md` §3).
- Latest handoff: `docs/ai/SESSION_HANDOFF_2026-12-12B.md` (plan of record: `SESSION_HANDOFF_2026-12-12.md` §2).

Where everything else lives:

| Need | Read |
|---|---|
| Open deferrals, each with a trigger for when to revisit | `docs/operations/deferred-debt-register.md` |
| Latest mission detail | the newest `docs/ai/SESSION_HANDOFF_*.md` |
| Mission history (verbatim, pre-2026-09-19) | `docs/ai/history/current-task-pointers-2026-08-to-2026-09.md` |
| Roles, brief intake, coverage matrix | `docs/ai/ORUWA_AI_ENGINEERING_OPERATING_MODEL.md` §2, §18, §19 |
| Project-level state and phase order | `docs/project/master-state.md`, `docs/strategy/oruwa-master-roadmap.md` |
