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

## 3. Next

1. **Live check (L5 remainder)** on preview.oruwa.jp, qa-4c-cafe-1, 375 px, JA + EN:
   - Make a store-scoped Manager of 駅前店 without reading mail: owner1 adds an employee at 駅前店 and invites the EXISTING account `oruwa.jp+owner5@gmail.com` (Owner of the unused qa-4c-cafe-5) → owner5 accepts via the in-app invitation banner → owner1 appoints 店長 with 「この店舗のみ」. Second login = chrome-devtools isolatedContext.
   - As owner5 in qa-4c-cafe-1: /manager shows only 駅前店, no store switch and no 全店舗; receipts tab and Weekly Review show 駅前店 only.
   - UX review list: month switch in the staff popup outside the load window; recipe save with a second tab on the other store (delete the test recipe after); NoLocationState if a no-store member is available.
2. Then pre-release debts (handoff 12-12 §2) → 4D demo → Block 2 (MIRAWII). INPIT consultation not done yet.

## 4. Bootstrap prompt

```
Продолжи по docs/ai/SESSION_HANDOFF_2026-12-12C.md (§3) и памяти; план до релиза — SESSION_HANDOFF_2026-12-12.md §2.
dev = #704 (L5), на Cloud DEV всё до 0158; следующая миграция 0159, pgTAP 0094.
Задача: живая проверка store-scoped менеджера 駅前店 на qa-4c-cafe-1 (§3 п.1), затем долги до релиза → 4D → Блок 2.
Правила как в SESSION_HANDOFF_2026-12-12B.md §5 (CTO-режим, Chrome — свои вкладки, учётки — после моего «да»).
```
