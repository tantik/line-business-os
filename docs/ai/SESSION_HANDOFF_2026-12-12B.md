# Session handoff 2026-12-12B — L4 done, next = L5

Plan of record unchanged: `docs/ai/SESSION_HANDOFF_2026-12-12.md` §2 (Block 1 → 2 → 3 → 4).

## 1. State

- `dev` HEAD = #702 (`16d87ff`, DEBT-139 L4) + this handoff PR. No open PRs, no in-flight branches.
- Cloud DEV: every migration through **0157** + Edge Function `platform-location` (unchanged this session — L4 has no migration). Next migration number: **0158**; next pgTAP file: **0093**.
- Founder 2026-12-12: INPIT / JPAA consultation on MIRAWII **not done yet** (domain purchase waits for it; Block 2 does not). QA credential entry on preview.oruwa.jp was allowed in that chat — ask again in a new chat.

## 2. DEBT-139 L4 — done (#702)

- Weekly Review: 「この店舗 / 全店舗」 for a caller managing 2+ open stores (`totalStoreChoices`: access `all` | `manage`). 全店舗 = per-store `api.weekly_review_summary` for each store, summed in TS (`sumWeeklyReviewSummaries`), rows not clickable, + 「店舗別」 card (active staff from `api.workforce_staff_directory`, clock-ins, late, unresolved issues, pending purchases).
- Receipts tab: 全店舗 month spend — total, by store, by category (`loadSpendAllStoresAction`).
- Three-way `has_permission` per store: an error fails the whole total, a real "no" leaves the store out.
- DEBT-139 (g) closed for the Weekly Review only (store from the page + prefetch keyed by store + week).
- Reviews: oruwa-reviewer (P2 fixed), oruwa-ux-i18n-reviewer (fixed / recorded), oruwa-db-security-reviewer PASS.
- Live-checked at 375 px, JA and EN: owner1 on qa-4c-cafe-1 (本店 + 駅前店) — open exceptions 107 (store) vs 141 (all); spend ¥1,234 = 本店 ¥1,234 + 駅前店 ¥0; owner2 (one store) sees no switch. Test receipt 「QA L4 all-stores test」 ¥1,234 (12/12, 本店) left in qa-4c-cafe-1. The console 400 on /manager is the Vercel Live toolbar `OPTIONS /`, not app code.
- Not live-checked: a store-scoped Manager (no such QA user yet) — part of L5.

## 3. Next = L5 (Block 1)

Scope (debt register DEBT-139 has the full text of each letter):

1. **Cross-store isolation probes.**
   - pgTAP (0093): a store-scoped Manager of 本店 gets nothing of 駅前店 through `api.weekly_review_summary`, `api.spend_receipts`, `api.workforce_staff_directory`, `api.manager_dashboard`, issues, purchases, inventory, operations; a Staff member of one store cannot read or write the other.
   - Live on qa-4c-cafe-1: create a store-scoped Manager for 駅前店 (Owner cabinet → 店長にする with 「この店舗のみ」; needs an employee at 駅前店 — move one or invite a QA address `oruwa.jp+…@gmail.com`), then check /manager, the 全店舗 switch (must be absent — one managed store), receipts, Weekly Review.
2. **(o)** RLS `wf_shift_requests_self_insert` (0097:191-198) does not tie `location_id` to the employee's home store → decide guard now (recommended: require the home store, help shifts are an F3 follow-up) and fix in 0158 together with (d)/(n) guards if cheap.
3. **(p)** `api.auto_schedule_load_inputs` (0125 ~248-261) reads cancelled preferences → add `status <> 'cancelled'` in 0158 (+ pgTAP).
4. **(e)** Realtime per-store topics (0127 topics are tenant-wide signals; refetch is RLS-checked) → decide: fix, or re-defer with a trigger (it leaks only "something changed", not data).
5. **(g)** rest: recipe save and staff month attendance take the store from the cookie → pass `locationId` from the page (`requireLocationChoice`), like the Weekly Review in #702.
6. **(h)–(n)** triage each: fix or re-defer to the production pack / brand rename with a reason and trigger ((i) term unification belongs to Block 2).

Reviews: migration → oruwa-db-security-reviewer; UI → oruwa-ux-i18n-reviewer + live 375 px; final → oruwa-reviewer. Then `db push` to Cloud DEV before merging the PR that needs it.

After L5: pre-release debts (handoff 12-12 §2) → 4D demo → Block 2.

## 4. Environment notes

- `chrome-devtools` MCP worked this session (isolatedContext per login). Close QA pages after use.
- preview.oruwa.jp builds from `dev` only — live QA after merging to dev.
- Stale worktrees still to clean in a batch (see 12-12 §4).

## 5. Bootstrap prompt for the next chat

```
Продолжи по docs/ai/SESSION_HANDOFF_2026-12-12B.md (§3 — L5) и памяти; план до релиза — SESSION_HANDOFF_2026-12-12.md §2.
dev = #702 (L4) + handoff-PR, открытых PR нет, на Cloud DEV всё до 0157 + функция platform-location; следующая миграция 0158, pgTAP 0093.

Задача: DEBT-139 L5 — проверки изоляции магазинов (pgTAP + живая проверка на qa-4c-cafe-1 со store-scoped
менеджером 駅前店) и хвосты DEBT-139 (o)(p)(e)(g)–(n): исправить или переотложить с причиной и триггером.
Потом — долги до релиза → демо 4D → Блок 2 (MIRAWII). INPIT-консультации ещё не было (Founder 2026-12-12).

Кто решает: ты — CTO, решения по разработке принимаешь сам (включая слияние в dev и db push на Cloud DEV);
ко мне — только продакшн/main, сообщения реальным людям, деньги/аккаунты/юридическое, .github/workflows. Одним списком.
Chrome — личный профиль, только свои новые вкладки; второй логин — chrome-devtools isolatedContext; закрывать после работы.
QA только на preview.oruwa.jp; учётки в .claude/qa-accounts.local.md (вводить — после моего «да» в этом чате).
Правила: миграции/RLS — oruwa-db-security-reviewer; видимый UI — oruwa-ux-i18n-reviewer + живая проверка на 375 px;
одна команда на вызов Bash; amend/force-push запрещены — новые коммиты или новая ветка. Общение на русском,
японские термины — с пояснением по-русски.
Коммерческие файлы (docs/commercial/, ORUWA_*_RU.md, NEW_CHAT_PROMPT_*_RU.md, qa121026-evidence/) не коммитить и не трогать;
добавлять только конкретные файлы.
```
