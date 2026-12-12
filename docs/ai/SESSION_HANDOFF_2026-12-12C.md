# Session handoff 2026-12-12C — L5 merged, live check of a store-scoped Manager pending

Plan of record unchanged: `docs/ai/SESSION_HANDOFF_2026-12-12.md` §2 (Block 1 → 2 → 3 → 4).

## 1. State

- `dev` = #704 (DEBT-139 L5) merged. Cloud DEV: every migration through **0158** (pushed and verified: 4 policies, 3 triggers, 3 validated FKs). Next migration **0159**, next pgTAP **0094**.
- Local pgTAP: 91 files / 3523 tests PASS. Web: typecheck / lint 0, 1344 tests.
- Founder said "да" (2026-12-12, this chat) to entering QA credentials on preview.oruwa.jp — ask again in a new chat.

## 2. L5 done (#704)

- 0158: home-store guard (restrictive INSERT policies on shifts / attendance / shift_requests / staff_messages + BEFORE UPDATE trigger `workforce.guard_employee_home_store`; tenant-wide callers and open slots exempt; tenant_id immutable), composite `(tenant_id, location_id)` FKs, `auto_schedule_load_inputs` skips cancelled preferences. Closes DEBT-139 (o), (d) for store Managers, (p).
- pgTAP 0093 (52 probes): views, dashboard RPCs, weekly review, store write RPCs, insert + update bypass.
- Web: (g) month attendance + recipe save use the page store; (h)/(j) JA/EN `NoLocationState` with sign-out.
- Reviews: DB/security PASS after fixes; UX/i18n no blockers (P3s fixed). Register DEBT-139 row has the full triage ((e), (k), (l), (n) re-deferred with triggers; (i) → Block 2; new submitWorkReport follow-up).

## 3. Live check done (2026-12-12, 375 px, JA)

- `oruwa.jp+owner5` is now a store-scoped 店長 of 駅前店 in qa-4c-cafe-1 (employee 「駅前 店長QA」, invited as an existing account, accepted via the in-app banner; noted in `.claude/qa-accounts.local.md`). As owner5: /manager shows only 駅前店, no store switch and no 全店舗; receipts tab ¥0 (the 本店 L4 test receipt is invisible); Weekly Review = 駅前店 only.
- (g) recipe: saved from a 駅前店 tab while the cookie was 本店 (second tab) → landed in 駅前店 (DB-checked); test recipe deleted.

## 4. Next

1. **Finish the L5 live checks** (preview.oruwa.jp, qa-4c-cafe-1, 375 px; owner1 = Owner, owner5 = 駅前店 store 店長; second login = chrome-devtools isolatedContext; close pages after):
   - **EN interface**: switch JA → EN (account menu) as owner1 and as owner5: /manager, Weekly Review incl. 全店舗 (owner1), receipts tab, staff detail popup, recipes popup — no Japanese-only strings, sentence case, no horizontal scroll.
   - **「利用できる店舗がありません」 (NoLocationState)**: needs a member who relates to no active store — e.g. invite an existing QA account to qa-4c-cafe-1 as a member without an employee row / manager role (or temporarily strip one in a test tenant). Open /manager, /inventory, /purchases, /operations in JA and EN: title + body, tab title, 「トップに戻る」 and the sign-out button work, no overflow at 375 / 320 px. Restore the test data afterwards.
   - **Staff month attendance with two tabs**: owner1 tab A on 本店 opens 山田 花子's staff detail popup and pages to a month outside the load window (3+ months back); tab B (same context) switches the store to 駅前店; back in tab A page the month again → still 本店 data, no error. For a visible difference first create one past attendance row for 山田 花子 at 本店 in that month (Cloud DEV test data) and delete it afterwards.
   - Small UX fix to consider: after accepting an invitation the person lands on 「アクセスできません」 on /manager instead of /staff (post-accept redirect).
2. Then pre-release debts (handoff 12-12 §2) → 4D demo → Block 2 (MIRAWII). INPIT consultation not done yet.

## 5. Bootstrap prompt

```
Продолжи по docs/ai/SESSION_HANDOFF_2026-12-12C.md (§4) и памяти; план до релиза — SESSION_HANDOFF_2026-12-12.md §2.
dev = #704 (L5) + handoff-PR, на Cloud DEV всё до 0158; следующая миграция 0159, pgTAP 0094.

Задача 1: доделать живые проверки L5 (§4 п.1): английская версия интерфейса; экран «нет доступного магазина»
(NoLocationState) на /manager, /inventory, /purchases, /operations; посещаемость сотрудника за месяц при двух открытых
вкладках на разных магазинах; по возможности — после принятия приглашения вести на /staff, а не на «нет доступа».
Задача 2: долги до релиза (SESSION_HANDOFF_2026-12-12.md §2) → демо 4D → Блок 2 (MIRAWII). INPIT-консультации ещё не было.

Кто решает: ты — CTO, решения по разработке принимаешь сам (включая слияние в dev и db push на Cloud DEV);
ко мне — только продакшн/main, сообщения реальным людям, деньги/аккаунты/юридическое, .github/workflows. Одним списком.
Chrome — личный профиль, только свои новые вкладки; второй логин — chrome-devtools isolatedContext; закрывать после работы.
QA только на preview.oruwa.jp; учётки в .claude/qa-accounts.local.md (owner1 = Owner qa-4c-cafe-1, owner5 = 店長 駅前店;
вводить — после моего «да» в этом чате).
Правила: миграции/RLS — oruwa-db-security-reviewer; видимый UI — oruwa-ux-i18n-reviewer + живая проверка на 375 px;
одна команда на вызов Bash; amend/force-push запрещены — новые коммиты или новая ветка. Общение на русском,
японские термины — с пояснением по-русски.
Коммерческие файлы (docs/commercial/, ORUWA_*_RU.md, NEW_CHAT_PROMPT_*_RU.md, qa121026-evidence/) не коммитить и не трогать;
добавлять только конкретные файлы.
```
