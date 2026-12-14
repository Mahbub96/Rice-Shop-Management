# Amin Traders: Development plan

12 December 2026 · Mahbub

**References.** [PRD](PRD.md) · [SRS](SRS.md) · [Architecture](ARCHITECTURE.md). IDs such as FR-SAL-6, BR-3, AT-5 point to those documents.

## How to read this plan

- The work follows the PRD release plan (Phases 1–4), with a **Phase 0** for project setup and a **Phase 5** for the parallel run and go-live.
- Each phase lists its **goal**, **tasks** (API, web, tests), **deliverables** and **exit criteria**. A phase is finished only when every exit criterion passes.
- Durations are estimates for **one full-time developer**. Adjust if the team changes.
- Assumptions: pnpm workspaces, a local Postgres in Docker, GitHub Actions for CI. Change these in Phase 0 if needed.

## Timeline

```mermaid
flowchart LR
    P0["Phase 0: Setup (1 week)"] --> P1["Phase 1: Foundation (2 weeks)"]
    P1 --> P2["Phase 2: Daily trade (3 weeks)"]
    P2 --> P3["Phase 3: Records and closing (3 weeks)"]
    P3 --> P4["Phase 4: Profit and launch prep (2 weeks)"]
    P4 --> P5["Phase 5: Parallel run and go-live (2+ weeks)"]
```

| Phase                    | Weeks | Cumulative | Main outcome                                                       |
| ------------------------ | ----- | ---------- | ------------------------------------------------------------------ |
| 0 Setup                  | 1     | 1          | Repo, CI, schema, server ready                                     |
| 1 Foundation             | 2     | 3          | Logins, roles, items, buyers, parties, opening data                |
| 2 Daily trade            | 3     | 6          | Purchases, sales, payments, due list, receipts                     |
| 3 Records and closing    | 3     | 9          | Returns, ledgers, edits/deletes, summary, cash closing, change log |
| 4 Profit and launch prep | 2     | 11         | Profit report, A4 print, hardening, training, production deploy    |
| 5 Parallel run           | 2+    | 13+        | App matches paper book for 2 weeks, paper retired                  |

---

## Phase 0: Setup and decisions (1 week)

**Goal.** A working skeleton that builds, tests and deploys, and a final database schema.

### Decisions to close first

- [x] Apply the four schema gap fixes (Architecture §7.4) and update the SRS data table.
- [x] Confirm the package manager (pnpm) and Node 22+ / PostgreSQL 16+.
- [ ] Choose a VPS provider and budget (SRS open issue); a staging server is enough for now.
- [ ] Get the owner to sign off the PRD's proposed items (needed before Phase 2).

### Tasks

**Repository and tooling**

- [x] Monorepo: `apps/api`, `apps/web`, `packages/shared`, `deploy/`, `docs/`.
- [x] TypeScript strict mode, ESLint, Prettier, shared `tsconfig` base.
- [x] `docker-compose.yml` with Postgres 16 (dev and test databases).
- [x] `.env.example`; config parsed with zod at start-up.

**API skeleton**

- [x] Express app: helmet, JSON limit, request id, pino logger, error handler, `/api/v1/health`.
- [x] Domain error classes and Bangla message map in `packages/shared`.
- [x] Money helpers (`bigint` paisa), Asia/Dhaka date helpers, `bigint` JSON serializer.

**Database**

- [x] Full `schema.prisma` (all tables, enums, indexes, unique rules) and the first migration.
- [x] Soft-delete Prisma client extension for entry models.
- [x] Seed: owner user, "Shop" location, settings row.

**Web skeleton**

- [x] Vite + React + TypeScript, React Router, TanStack Query, React Hook Form, Tailwind.
- [x] Noto Sans Bengali self-hosted; `bn.ts` strings; `toBnDigits`, `formatTaka`, `formatDate`.
- [x] App layout: header, menu, 360 px mobile-first shell; PWA manifest and icons.

**Quality and delivery**

- [x] Vitest for unit and integration; test DB reset helper.
- [x] GitHub Actions: lint → typecheck → test (Postgres service) → build.
- [ ] Staging VPS: Nginx, HTTPS, systemd unit, deploy script with `prisma migrate deploy`.

### Exit criteria

- `pnpm dev` runs the API and web locally; `/api/v1/health` returns OK with a DB check.
- CI is green on the main branch.
- Staging serves the web shell over HTTPS.
- The schema has been reviewed against the SRS and Architecture §7.4.

---

## Phase 1: Foundation (2 weeks)

**Goal.** People can sign in with the correct role, and all master data plus opening balances from the paper book can be entered.

### Week 2: Auth, users, settings

**API**

- [x] Login with phone or email + password (argon2id), sessions table, httpOnly cookie (FR-AUTH-1).
- [x] Lock the account for 15 minutes after 5 failures; limit the login route to 10 attempts a minute per IP (SEC-6).
- [x] `requireAuth`, `requireRole('owner')`, CSRF double-submit (SEC-1, SEC-5).
- [x] Logout, `GET /auth/me`, change own password.
- [x] Users: owner creates, deactivates, resets password, sets role; deactivation and password reset end that user's sessions (FR-AUTH-2).
- [x] Settings: shop name, address, phone, staff discount limit, default print size.
- [x] Change log writer (`audit/changeLog`) used from now on for every edit (FR-LOG-1).

**Web**

- [x] Sign-in screen; session bootstrap; role context; owner-only route guard.
- [x] Home screen with four large buttons (UX-1); menu for the rest of the screens.
- [x] Settings and Users screens (owner).
- [x] Shared components: `BigButton`, `ConfirmDialog` (UX-6), `MoneyInput`, `BagInput`, toast/error display (UX-9).

### Week 3: Master data and opening data

**API**

- [x] Items: create, edit, deactivate; unique brand + size; owner-only price change, logged (FR-ITEM-1 to 3).
- [x] Buyers and parties: create, edit, search by name/phone, recent first (UX-4).
- [x] Stock view from movements (FR-ITEM-4).
- [x] Opening balances: opening stock per item (bags + unit cost → batch + movement), opening buyer due, opening party balance, all marked "opening" (FR-INIT-1, INIT-2).
- [x] _(Should)_ CSV import for opening data (FR-INIT-2).

**Web**

- [x] Items, Buyers, Parties screens; `SearchSelect` with type-ahead.
- [x] Stock screen (bags per item).
- [x] Opening data wizard: stock → buyer dues → party balances → review.

### Tests

- [x] Auth: wrong password, lockout, deactivated user, session expiry, CSRF missing.
- [x] Staff hitting owner routes gets 403 (users, settings, price change).
- [x] Item uniqueness; inactive items hidden from pickers.
- [x] Opening stock creates batches and movements; stock screen totals match.

### Exit criteria

- Owner and staff accounts sign in; staff cannot reach owner screens or endpoints.
- All items, buyers, parties and opening balances from a sample of the paper book are entered and show correctly.
- Every screen built so far is in Bangla with Bangla digits, and works at 360 px.

---

## Phase 2: Daily trade (3 weeks)

**Goal.** Staff can run the counter from the app: buy, sell, take and make payments, see dues, and print receipts.

> [!IMPORTANT]
> The owner must sign off FIFO, short-stock blocking and the payment-method list before this phase starts.

### Week 4: Core engines and purchases

**API**

- [ ] Row-lock helpers (`lockItems`, `lockCounterparty`) and a closed-day guard stub (Architecture §5.3).
- [ ] FIFO engine: take bags oldest-first, return per-batch takes, `ShortStock` error (BR-3, FR-ITEM-6).
- [ ] Allocation engine: oldest-due-first split, unallocated remainder = advance (BR-4, ADR-6).
- [ ] Balance service: buyer/party balance and open dues (BR-2).
- [ ] Purchases: multi-line, transport and labour split equally per bag into batch unit cost, pay now / on due / use advance (FR-PUR-1 to 4, PRO-4).
- [ ] Advance payment to a party with no purchase (PUR-4).

**Web**

- [ ] New purchase screen: party search, item lines, transport and labour (folded), payment, live totals (UX-3, UX-5).

### Week 5: Sales and receipts

**API**

- [ ] Sales: multi-line; price locked for staff; discount limit; delivery; pay now / on due / use advance; promised date; walk-in buyer must pay in full (FR-SAL-1 to 5).
- [ ] Receipt number: advisory lock, yearly gap-free sequence (FR-SAL-6, BR-10).
- [ ] Role serializers: staff DTO has no cost fields (SEC-3).
- [ ] `GET /sales/:id/receipt` data.

**Web**

- [ ] New sale screen: buyer search or Walk-in, item lines with pre-filled price, discount, delivery (folded), payment, promised date (folded), live totals, confirm summary.
- [ ] After save: Print receipt / New sale / Home (FR-SAL-7).
- [ ] Receipt print route with 58 mm and 80 mm CSS (PRT-1, PRT-2).

### Week 6: Payments, dues, stock adjustments

**API**

- [ ] Payments in and out: method, reference, apply to one sale/purchase or to the total balance; excess becomes advance (FR-PAY-1, 2).
- [ ] Due lists for buyers and parties: total, oldest date, days, promised date, sort by amount or age, search (FR-PAY-3, 4).
- [ ] Stock adjustments: damaged (FIFO out, cost recorded) and count correction (FR-ITEM-5).

**Web**

- [ ] Receive / make payment screen.
- [ ] Due list screen (overdue promised dates shown in red); tap a row to open the ledger later in Phase 3.
- [ ] Stock adjustment form on the stock screen.

### Tests (must pass)

- [ ] AT-1 part-paid sale, AT-2 short stock, AT-3 staff price lock, AT-4 discount limit.
- [ ] AT-5 oldest due first, AT-6 overpayment becomes advance, AT-7 FIFO cost.
- [ ] Concurrency: two parallel sales of the last bags (one succeeds); parallel payments; receipt numbers stay gap-free when 20 sales are saved at once.
- [ ] Transaction rollback: a failure halfway through a save leaves nothing behind (NFR-6).
- [ ] First receipt test on the shop's real printer (an early check for AT-12).

### Exit criteria

- A staff user records a 10-bag part-paid sale and prints a receipt in under 1 minute (NFR-4).
- The due list matches hand-calculated dues for the test data.
- Stock after a mix of purchases, sales and adjustments equals the sum of movements.

---

## Phase 3: Records and closing (3 weeks)

**Goal.** Mistakes can be corrected safely, history can be printed, and every day can be closed with a cash count.

**Implementation status.** The current branch includes the Phase 3 accounting foundation. Returns, historical ledger opening balances, cumulative stock summaries, cash closing review flags, owner-only delete and restore endpoints, dependency blocking, and additional integration coverage are implemented. Full edit and reverse-then-reapply support, ledger print layouts, consistency jobs, and a database-backed acceptance run remain before this phase can be marked complete.

### Week 7: Edit, delete, restore

**API**

- [ ] Reverse-then-reapply edits for sales, purchases, payments and adjustments (FR-LOG-4).
- [ ] Soft delete that reverses stock, FIFO takes, allocations and balances (FR-LOG-2, LOG-3).
- [ ] Refuse to delete a purchase whose bags are already sold; refuse a restore when stock is now short (FR-LOG-3).
- [ ] Owner restore endpoint; change log rows for edit, delete and restore.

**Web**

- [ ] Edit and delete actions on entry detail screens, with confirmation.
- [ ] Change log screen (owner): filter by user, date, entry type; deleted entries; restore.

### Week 8: Returns and ledgers

**API**

- [ ] Buyer return: limit to returnable bags, put bags back into the batches they came from, settle by reducing due, cash refund or keeping as advance (FR-RET-1, 2).
- [ ] Return to party: from the chosen purchase's batch or oldest, reduce what the shop owes or create a refund due (FR-RET-3).
- [ ] Buyer and party ledgers: opening balance, entries, debit/credit, running balance, date range (default 3 months) (FR-LED-1, 2).

**Web**

- [ ] Return screen (buyer or party).
- [ ] Ledger screens, linked from the due list and from buyer/party pages.
- [ ] Ledger print at receipt width; save as PDF via the print dialog (FR-LED-3).

### Week 9: Daily summary and cash closing

**API**

- [ ] Daily summary figures for a date (BR-6, FR-DAY-1).
- [ ] Expected cash from cash-method entries only (BR-7); closing stores opening, expected, counted, difference (FR-DAY-2).
- [ ] Closed-day guard enforced for staff on every write; owner reopen, logged (FR-DAY-3).
- [ ] Nightly consistency check (batches vs movements, allocations vs payments) (Architecture §11).

**Web**

- [ ] Today's summary and closing screen: figures, cash count input, difference, close day; owner reopen.

### Tests (must pass)

- [ ] AT-8 buyer return, AT-9 cash closing and day lock, AT-10 delete and restore.
- [ ] NFR-10: every edit, delete, restore and reopen writes exactly one log row (automated test for each entry type).
- [ ] Edit a sale's quantity and price: stock, FIFO cost and due are all correct afterwards.
- [ ] Ledger running balance equals the balance service for 50 random entries.

### Exit criteria

- One full simulated week (purchases, sales, payments, returns, mistakes fixed, daily closings) produces dues, stock and cash that match a hand-kept sheet.

---

## Phase 4: Profit and launch prep (2 weeks)

**Goal.** The owner sees profit, the app is hardened and deployed to production, and staff are trained.

**Implementation status.** The owner-only FIFO profit endpoint and screen, supplier-return adjustments, previous-due receipts, print styles, and an owner consistency-check endpoint are implemented. Production deployment, performance testing, backup restoration and staff training still require staging verification.

### Week 10: Profit, A4 printing, polish

**API**

- [ ] Profit report: date range, total and per item; net sales − FIFO cost − damaged cost ± returns (BR-5, FR-PRO-1). Owner only.
- [ ] Views for heavy reports (`v_profit_lines`, balances, dues) if timings require them (Architecture §7.3).

**Web**

- [ ] Profit screen: day / month / custom range, per item (PRO-5).
- [ ] A4 layouts for receipts, ledgers and the daily summary.
- [ ] Previous-due line on the receipt (SRS open issue default).
- [ ] Review every screen for English text, field count, tap targets and error wording (NFR-5, UX-1 to UX-9).

### Week 11: Hardening and production

- [ ] AT-11: a staff session gets 403 from profit; no cost fields appear in any staff response (check every endpoint).
- [ ] AT-12: Bangla prints correctly on 58 mm, 80 mm and A4.
- [ ] Performance: seed 50,000 sales; sale save under 1 s; screens under 2 s on a mid-range Android phone (NFR-1, NFR-2).
- [ ] Security pass: headers, CSP, cookie flags, rate limits, dependency audit, least-privilege DB role.
- [ ] Production VPS: Nginx, HTTPS, systemd, firewall, SSH keys only.
- [ ] Nightly `pg_dump` backup to off-server storage, kept 14 days; **restore drill** (NFR-8).
- [ ] Uptime monitor on `/api/v1/health`; alerts for errors and failed backups (NFR-7).
- [ ] Staff training: 15-minute session, then a test sale with part payment done without help (NFR-3).
- [ ] Short Bangla user guide (one page per daily task).

### Exit criteria

- AT-1 to AT-12 all pass on production-like data.
- Restore drill completes successfully.
- Owner signs off the production build.

---

## Phase 5: Parallel run and go-live (2 weeks minimum)

**Goal.** Prove the app matches the paper book, then retire the paper book.

- [ ] Enter real opening balances on the go-live date (opening wizard or CSV).
- [ ] Staff record **every** entry in both the app and the paper book.
- [ ] Each evening the owner compares stock, dues and cash; any mismatch is logged and fixed the same day.
- [ ] The developer fixes bugs on staging and deploys to production outside shop hours.
- [ ] **Go-live gate:** 14 consecutive days with no unexplained mismatch.
- [ ] Retire the paper book. From then on, track the PRD success measures (no paper entries after 4 weeks, sale under 1 minute, closing done daily, monthly stock check matches).

---

## Cross-cutting rules for every phase

- **Definition of done** for any feature:
  - API rule tests pass and the web screen is wired up.
  - All text is Bangla; the screen works at 360 px.
  - The change log is written for edits and deletes.
  - Staff responses carry no cost data.
  - CI is green and the change is deployed to staging.
- **Branching:** short feature branches → pull request → CI → merge to `main` → automatic deploy to staging. Production deploys are manual and tagged.
- **Migrations:** only through Prisma Migrate; never edit an applied migration.
- **Demo:** at the end of each phase, show the owner on staging and record feedback before starting the next phase.

## Risks to the plan

| Risk                                           | Effect on plan        | Response                                                                       |
| ---------------------------------------------- | --------------------- | ------------------------------------------------------------------------------ |
| Owner sign-off on proposed items is late       | Phase 2 blocked       | Get it during Phase 0–1; build on the SRS defaults meanwhile                   |
| Thermal printer cannot render Bangla well      | Phase 2 receipts fail | Test the real printer in week 5; fall back to printing the receipt as an image |
| Edit/delete with FIFO is harder than estimated | Phase 3 slips         | Phase 3 is scheduled for 3 weeks; restrict edits to non-closed days first      |
| Messy paper-book opening data                  | Phase 5 delayed       | Start collecting opening figures in Phase 1; use the CSV import                |
| Single developer is unavailable                | Whole plan slips      | Keep docs and tests current so someone else can take over                      |
