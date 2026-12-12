# Session handoff 2026-12-12 — status after the pause, release plan of record

## 1. State (checked 2026-12-12)

- `dev` HEAD `c433e78` (#700). No open PRs, no in-flight branches. No product code since 2026-11-19.
- Cloud DEV has every migration through **0157** and the Edge Function `platform-location`.
- DEBT-139 L1–L3c are done and live-checked (see `SESSION_HANDOFF_2026-11-19.md`).
- Not built yet: L4/L5, the 4D demo tenant, the MIRAWII rename in code, MFA for platform staff, the `/owner` cabinet, billing/Stripe (no code at all), the sales site `apps/site`, legal pages, the production pack.
- Brand: **MIRAWII** (Founder 2026-11-19); the rename in code is deliberately postponed until Block 1 below is closed (Founder 2026-12-12).

## 2. Release plan of record (Founder approved 2026-12-12)

Estimates are Lead working days. Each block closes before the next starts.

### Block 1 — product ready to sell (now)

| Step | Scope | Est. |
|---|---|---|
| L4 | 「全店舗」 (all stores) totals in Owner views: weekly review, spend, people. Design: `docs/architecture/multi-location-design-2026-11-02.md` | 1–1.5 |
| L5 | Cross-store isolation probes (pgTAP + live two-store QA on `qa-4c-cafe-1`); DEBT-139 (o) self-insert policy location, (p) `api.auto_schedule_load_inputs` ignores cancelled preferences, (e) Realtime per store, remaining (g)–(n) triaged (fix or re-defer with a trigger) | 1–1.5 |
| Pre-release debts | DEBT-141 (sharp pixel limit), DEBT-092, DEBT-112, DEBT-113, DEBT-119, DEBT-123 rest, DEBT-109, DEBT-086 rest, DEBT-053 JA strings — each fixed or explicitly re-deferred to the production pack with a reason | 1.5–2 |
| 4D | "Ideal" demo tenant via the console: 5 staff, one month of realistic data, 2 stores; screenshots / short video for the site | 1 |

### Block 2 — rename to MIRAWII in code (stage B)

User-visible strings JA/EN, email sender name and templates, logo/favicon, page titles, docs; safe internal names only (no DB schema, cookie or table renames without a migration plan). Before the site and the cabinet, because both carry the brand. **~2 days.**

### Block 3 — console, cabinet, billing, site (all free / test mode)

| Step | Scope | Est. |
|---|---|---|
| Console minimum | DEBT-128 (b): MFA (aal2) for platform staff + platform audit; full separate `apps/admin` on `admin.` later (+3 days, when clients grow) | 1 |
| `/owner` cabinet | Plan, members and roles, profile, usage; payment shown as 「準備中」 | 2–3 |
| Stripe test mode | `billing` schema, subscription per tenant, trial, failed payment → grace → read-only, webhooks via Edge Functions | 4–5 |
| Sales site `apps/site` | Structure, JA copy, real screenshots from 4D; on `*.vercel.app` | 4–5 |

Plan detail: `docs/architecture/site-cabinet-console-plan.md` §9.

### Block 4 — purchases and launch (Founder gates)

Domain `mirawii.jp` (after the trademark consultation), trademark filing (class 42), lawyer for 特商法 / privacy / terms, Vercel Pro from the first client (incl. trial clients), domain move, production pack (~2–3 Lead days; production DB and deploy run by the Founder from the Lead's checklist).

**Total Lead work ≈ 25 working days (5–6 weeks).** Calendar time depends on the Founder inputs below.

## 3. Founder inputs (one list)

1. INPIT / JPAA free consultation on MIRAWII (memo: `docs/commercial/trademark-consultation-mirawii-2026-11-19.md`, local) → then buy the domain. Status unknown on 2026-12-12.
2. Stripe Japan account on the 個人事業主 — needed at the Stripe step.
3. For the site: 3–5 reference sites with one line "why", and the main call to action (trial / demo request / LINE friend add).

## 4. Environment notes

- `chrome-devtools` MCP failed to connect on 2026-12-12 (CONNECT_TIMEOUT): restart VS Code or open a new chat before live QA; fallback = Claude in Chrome.
- Entering QA credentials on `preview.oruwa.jp` needs the Founder's "yes" in each new chat.
- Stale worktrees to clean in a batch, incl. the locked `agent-afe889dc8c5698684` and `.claude/worktrees/l3c-console`.

## 5. Bootstrap prompt for the next chat

```
Продолжи по docs/ai/SESSION_HANDOFF_2026-12-12.md (план до релиза §2) и памяти.
dev = c433e78 (#700), открытых PR нет, на Cloud DEV всё до 0157 + функция platform-location.

Порядок (утверждён 2026-12-12), блоки закрываются по очереди:
Блок 1 «продукт готов к продаже»: L4 「全店舗」 итоги для владельца → L5 проверки изоляции магазинов
+ DEBT-139 (o)(p)(e)(g)–(n) → долги до релиза (§2) → демо 4D.
Когда Блок 1 закрыт — Блок 2: переименование в MIRAWII в коде. Потом Блок 3 (MFA консоли → кабинет /owner
→ Stripe test → сайт) и Блок 4 (покупки и продакшн — через меня).
Начни с L4: прочитай docs/architecture/multi-location-design-2026-11-02.md, предложи коротко дизайн и делай.

Кто решает: ты — CTO, решения по разработке принимаешь сам; ко мне — только продакшн/main, сообщения реальным людям,
деньги/аккаунты/юридическое, .github/workflows. Одним списком.
Спроси у меня, была ли консультация INPIT по MIRAWII (§3).
Chrome — личный профиль, только свои новые вкладки; второй логин — chrome-devtools isolatedContext; закрывать после работы.
QA только на preview.oruwa.jp; учётки в .claude/qa-accounts.local.md (вводить — после моего «да» в этом чате).
Правила: миграции/RLS — oruwa-db-security-reviewer; видимый UI — oruwa-ux-i18n-reviewer + живая проверка на 375 px;
одна команда на вызов Bash; amend/force-push запрещены — новые коммиты или новая ветка. Общение на русском,
японские термины — с пояснением по-русски.
Коммерческие файлы (docs/commercial/, ORUWA_*_RU.md, NEW_CHAT_PROMPT_*_RU.md, qa121026-evidence/) не коммитить и не трогать;
добавлять только конкретные файлы.
```
