# Amin Traders: Architecture

12 December 2026 · Mahbub

**References.** [PRD](PRD.md) · [SRS](SRS.md). Requirement IDs (FR-SAL-6, BR-3, SEC-2 and so on) point back to those documents.

## 1. Purpose and scope

This document describes how the Amin Traders app is built: its parts, how they talk, where each rule lives, how data is stored, and how it is deployed and run. It is the guide for developers. Where the SRS says *what*, this says *how*.

**Architecture drivers** (the requirements that shape the design most):

| Driver | Source | Design response |
| --- | --- | --- |
| Money and stock must always be right | NFR-6, BR-1 to BR-10, C-3 | One DB transaction per save, paisa as integers, figures derived from movements |
| Staff must never see cost or profit | PERM-1, SEC-3, AT-11 | Role-specific serializers in the API; cost fields never leave the server for staff |
| Rules enforced on the server, not the screen | SEC-1, SEC-2 | All rules in API service layer; the browser sends inputs only, never totals |
| Every change traceable and reversible | LOG-1 to LOG-3, FR-LOG-4 | Soft delete, reverse-then-reapply edits, change log in the same transaction |
| No backend-as-a-service | C-4 | Own Express API, own auth, own Postgres, own backups |
| Bangla, phone-first, prints on receipt printers | C-1, UX-1 to UX-9, PRT-1 | React SPA with Bangla strings and digits, CSS print layouts, embedded Bangla font |
| Small scale, one shop | A-4 | Single VPS, a modular monolith, no queues or microservices |

## 2. System context

```mermaid
flowchart LR
    O["Owner (phone / desktop)"] --> APP["Amin Traders app"]
    S["Staff (Android phone)"] --> APP
    APP --> PR["Receipt printer 58/80 mm or A4 printer (browser print dialog)"]
    APP --> BK["Off-server backup storage"]
    UM["Uptime monitor"] --> APP
```

There are no outside business services in v1: no SMS, no bKash/Nagad/bank APIs (C-5). Payment methods are labels on a record.

## 3. Container view

```mermaid
flowchart LR
    B["Browser: React + Vite SPA (PWA)"] -- "HTTPS JSON /api/v1" --> N["Nginx (TLS, static files, reverse proxy)"]
    N --> API["Node.js 22 API: Express + TypeScript"]
    API -- "Prisma Client" --> DB[("PostgreSQL 16")]
    CRON["Nightly backup job (pg_dump)"] --> DB
    CRON --> OFF["Off-server storage"]
```

| Container | Technology | Responsibility |
| --- | --- | --- |
| Web app | React 18, Vite, TypeScript, PWA manifest | Bangla screens, forms, live totals, print layouts. Holds no business authority |
| Nginx | Nginx + Let's Encrypt | HTTPS termination, serves built SPA, proxies `/api/v1` to the API, gzip, security headers backup |
| API | Node.js 22 LTS, Express, TypeScript, Prisma, zod, argon2 | Auth, sessions, role checks, business rules, transactions, reports, change log |
| Database | PostgreSQL 16 | 20 tables (SRS Data requirements), views for heavy reports |
| Backup job | systemd timer or cron + `pg_dump` + rclone/rsync | Nightly dump, 14-day retention, off-server copy (NFR-8) |

**Style:** a *modular monolith*. One API process, split into feature modules with clear boundaries. This fits 10 users and ~200 entries a day and keeps transactions simple (one database, one connection pool).

## 4. Repository layout

A single repository with npm workspaces (or pnpm), so the API and the web app share zod schemas and types (SEC-4).

```
rice-shop-management/
├── apps/
│   ├── api/                      # Express API
│   │   ├── prisma/
│   │   │   ├── schema.prisma     # 20 models
│   │   │   ├── migrations/       # Prisma Migrate only (C-4)
│   │   │   └── seed.ts           # owner user, "Shop" location, settings row
│   │   ├── src/
│   │   │   ├── app.ts            # express app, middleware chain
│   │   │   ├── server.ts         # listen, graceful shutdown
│   │   │   ├── config/           # env parsing (zod)
│   │   │   ├── middleware/       # requireAuth, requireRole, csrf, rateLimit, errorHandler
│   │   │   ├── lib/              # prisma client, money, dates (Asia/Dhaka), locks, errors
│   │   │   ├── modules/
│   │   │   │   ├── auth/         # login, logout, me, password, sessions
│   │   │   │   ├── users/
│   │   │   │   ├── settings/
│   │   │   │   ├── items/        # items, price change
│   │   │   │   ├── stock/        # stock view, adjustments, FIFO engine
│   │   │   │   ├── buyers/
│   │   │   │   ├── parties/
│   │   │   │   ├── purchases/
│   │   │   │   ├── sales/
│   │   │   │   ├── payments/     # payments, allocation engine
│   │   │   │   ├── returns/
│   │   │   │   ├── ledgers/      # buyer/party ledgers, dues lists
│   │   │   │   ├── closings/     # daily summary, cash closing, reopen
│   │   │   │   ├── reports/      # profit (owner only)
│   │   │   │   ├── audit/        # change log, restore
│   │   │   │   └── opening/      # opening balances, CSV import
│   │   │   └── routes.ts         # mounts module routers under /api/v1
│   │   └── test/                 # integration tests against a test Postgres
│   └── web/                      # React SPA
│       ├── public/               # manifest, icons, Noto Sans Bengali font
│       └── src/
│           ├── app/              # router, providers, layout, menu
│           ├── api/              # fetch client, TanStack Query hooks
│           ├── features/         # sale, purchase, payment, return, dues, ledger, stock, summary, profit, audit, admin
│           ├── components/       # BigButton, SearchSelect, MoneyInput, ConfirmDialog, ...
│           ├── print/            # Receipt, LedgerPrint, print CSS (58/80/A4)
│           ├── i18n/             # bn.ts strings, Bangla digits, taka & date formatters
│           └── auth/             # session state, role guard
├── packages/
│   └── shared/                   # zod schemas, enums, DTO types, error codes, money helpers
├── deploy/                       # nginx.conf, systemd units, backup script
├── docs/                         # PRD, SRS, ARCHITECTURE
└── .github/workflows/            # CI
```

## 5. API architecture

### 5.1 Request pipeline

Every request passes the same chain. Business rules live only in the service layer.

```mermaid
flowchart LR
    R["Request"] --> H["helmet, json limit, request id, logger"]
    H --> RL["rate limit (login)"]
    RL --> A["requireAuth: session cookie to user"]
    A --> C["csrf check (POST/PATCH/DELETE)"]
    C --> RO["requireRole (owner-only routes)"]
    RO --> V["zod validate body/query"]
    V --> CT["controller"]
    CT --> SV["service: rules + transaction"]
    SV --> SE["role serializer"]
    SE --> RES["JSON response"]
```

### 5.2 Layers inside a module

| Layer | Does | Must not |
| --- | --- | --- |
| Router | Declares route, middleware, schema | Contain logic |
| Controller | Maps HTTP to service call, picks serializer by role | Touch Prisma |
| Service | Business rules, opens the transaction, calls engines, writes change log | Know about HTTP |
| Repository / queries | Prisma calls, raw locked queries | Decide rules |
| Serializer | Shapes output per role (owner / staff), formats nothing (formatting is the web's job) | Leak cost to staff |

**Shared engines** (pure-ish domain code, unit-tested hard, called by several services inside their transaction):

- `stock/fifoEngine` – take bags from oldest batches, return per-batch takes (BR-3); put bags back (returns, deletes).
- `payments/allocationEngine` – split an amount oldest-due-first (BR-4); compute unallocated remainder (= advance).
- `ledgers/balance` – buyer / party balances (BR-2).
- `closings/guard` – "is this date closed?" check (FR-DAY-3).
- `audit/changeLog` – write log row with old/new JSON (FR-LOG-1).
- `lib/money` – paisa arithmetic on `bigint`, never `number` for money.

### 5.3 Transaction pattern

Every write uses one interactive Prisma transaction at `READ COMMITTED` with explicit row locks:

```ts
await prisma.$transaction(async (tx) => {
  await closingGuard.assertOpen(tx, input.date, user);        // FR-DAY-3
  await locks.lockItems(tx, itemIds);                          // SELECT ... FOR UPDATE, sorted ids
  rules.assertPrice(user, lines, items);                       // SEC-2, FR-SAL-2
  rules.assertDiscount(user, input.discount, settings);        // BR-8
  const takes = await fifo.take(tx, lines);                    // throws ShortStock (FR-ITEM-6)
  const receiptNo = await receipts.next(tx, year);             // BR-10
  const sale = await tx.sale.create(...);                      // sale, lines, line batches
  await stock.writeMovements(tx, ...);                         // −bags
  await payments.applyAtSale(tx, ...);                         // paid now / use advance
  return sale;
}, { timeout: 10_000 });
```

**Concurrency rules**

- Stock: lock the item's open batches with `SELECT ... FROM batches WHERE item_id = ANY($1) AND bags_left > 0 ORDER BY item_id, received_at, id FOR UPDATE` (Prisma tagged template, SEC-7). Locking in sorted item order prevents deadlocks; two staff selling the last bags cannot both succeed.
- Payments: lock the buyer/party row (`FOR UPDATE`) before allocating, so two payments do not both settle the same due.
- Receipt numbers: `pg_advisory_xact_lock(hash('receipt', year))`, then `max(receipt_no) + 1` for that year. The lock is released at commit, so numbers stay gap-free (deleted sales keep their number).
- Closed-day guard reads `cash_closings` for the date inside the same transaction.

### 5.4 Error model

Services throw typed domain errors; one `errorHandler` maps them to status + Bangla message. Codes live in `packages/shared`, messages in Bangla on both sides.

| Error | HTTP | Example message |
| --- | --- | --- |
| ValidationError (zod) | 400 | "বস্তার সংখ্যা ১ বা তার বেশি হতে হবে" |
| Unauthenticated | 401 | "আবার লগইন করুন" |
| Forbidden | 403 | "এই কাজের অনুমতি আপনার নেই" |
| NotFound | 404 | "এন্ট্রি পাওয়া যায়নি" |
| ShortStock | 409 | "স্টকে আছে মাত্র ৫ বস্তা" |
| DiscountOverLimit | 422 | "সর্বোচ্চ ছাড় ১০০ টাকা" |
| DayClosed | 423 | "এই দিনের হিসাব বন্ধ, মালিকের অনুমতি লাগবে" |
| Unexpected | 500 | "কিছু একটা সমস্যা হয়েছে, আবার চেষ্টা করুন" (details only in server log) |

## 6. Core domain flows

### 6.1 Save a sale (FR-SAL-1 to 7)

```mermaid
sequenceDiagram
    participant W as Web app
    participant A as API (sales service)
    participant D as PostgreSQL
    W->>A: POST /sales (buyer, lines, discount, paid, method)
    A->>A: zod validate, role check
    A->>D: BEGIN
    A->>D: closed-day check
    A->>D: lock batches FOR UPDATE (sorted item ids)
    A->>A: price and discount rules
    A->>A: FIFO take per line (or ShortStock)
    A->>D: advisory lock, next receipt no
    A->>D: insert sale, sale_lines, sale_line_batches
    A->>D: update batches.bags_left, insert stock_movements (−)
    A->>D: insert payment + allocation (paid now) or allocations from advance
    A->>D: COMMIT
    A-->>W: sale (staff serializer: no cost fields)
    W->>W: show Print / New sale / Home
```

### 6.2 Payments and advances (BR-2, BR-4)

- A payment row records money that moved. Its **allocations** say which sales (or purchases) it settled.
- **Advance = sum of unallocated payment amounts** for that buyer/party (plus negative opening balance and return credits kept as advance). No separate advance table is needed.
- "Use advance" on a new sale creates allocation rows from the oldest payments that still have an unallocated remainder. No new money moves, so cash closing is not affected.
- Due of a sale = total − allocations − return credits set against it (BR-1).

### 6.3 FIFO costing (BR-3, BR-5)

- Each purchase line (or opening stock) creates a **batch** with `unit_cost = unit_price + (transport + labour) ÷ total bags on that purchase` (PRO-4, equal split default).
- A sale line consumes batches oldest-first and saves each take in `sale_line_batches` with the unit cost at that moment. Profit is computed from these saved rows, so later edits elsewhere do not change past profit silently.
- Damaged adjustments consume batches the same way and book the cost as loss.
- Buyer return puts bags back into the **same batches** the sale took from (FR-RET-2), latest-taken first.

### 6.4 Edit, delete, restore (FR-LOG-1 to 4)

```mermaid
flowchart LR
    E["Edit request"] --> T["Transaction"]
    T --> SN["Snapshot old entry as JSON"]
    SN --> RV["Reverse effects: return bags to batches, remove movements, remove allocations"]
    RV --> AP["Re-apply new version through the normal create path"]
    AP --> LG["Write change_log (edit, old, new)"]
    LG --> CM["Commit"]
```

- **Delete** = reverse effects + set `deleted_at` + log `delete`. Rows are never physically removed.
- **Restore** (owner) = re-apply through the create path (FIFO may pick different batches if stock changed; refused with a message if stock is no longer enough, FR-LOG-3) + clear `deleted_at` + log `restore`.
- Deleting a purchase whose batches were already partly sold is refused unless enough unsold bags remain; the message names the sales involved.
- Deleting a payment frees its allocations; affected sales become due again (also the bounced-cheque default).

### 6.5 Daily closing (FR-DAY-1 to 3, BR-6, BR-7)

- `GET /summary/daily?date` computes BR-6 figures from entries for that Asia/Dhaka date.
- Expected cash = previous closing's counted cash + Cash-method inflows − Cash-method outflows (BR-7).
- `POST /closings` stores expected, counted, difference. From then on the closed-day guard blocks staff writes dated that day. Owner reopen sets `reopened = true` and logs `reopen`.

## 7. Data architecture

### 7.1 Principles

1. **Derived, never typed.** Stock = Σ `stock_movements`; balances = entries − allocations. `batches.bags_left` is the only maintained counter, kept in step inside the same transaction and checked by a nightly consistency query against movements.
2. **Money in paisa** as `BigInt` (Prisma) / `bigint` (Postgres). Serialized to JSON as integer strings or numbers within safe range; the web converts for display only.
3. **Soft delete everywhere** on entry tables (`deleted_at`); all report queries filter `deleted_at IS NULL`. A Prisma client extension adds this filter by default for entry models.
4. **Audit columns** on every entry table: `id uuid`, `created_by`, `created_at`, `updated_at`, `deleted_at`.
5. **Dates.** Business dates are `date` in Asia/Dhaka; timestamps are `timestamptz` in UTC.

### 7.2 Entity relationships

```mermaid
erDiagram
    USER ||--o{ SESSION : has
    ITEM ||--o{ BATCH : "stocked as"
    LOCATION ||--o{ BATCH : holds
    PARTY ||--o{ PURCHASE : supplies
    PURCHASE ||--|{ PURCHASE_LINE : has
    PURCHASE_LINE ||--o| BATCH : creates
    BUYER ||--o{ SALE : buys
    SALE ||--|{ SALE_LINE : has
    SALE_LINE ||--|{ SALE_LINE_BATCH : "costed by"
    BATCH ||--o{ SALE_LINE_BATCH : "taken in"
    BUYER ||--o{ PAYMENT : pays
    PARTY ||--o{ PAYMENT : "is paid"
    PAYMENT ||--o{ PAYMENT_ALLOCATION : "split into"
    SALE ||--o{ PAYMENT_ALLOCATION : settles
    PURCHASE ||--o{ PAYMENT_ALLOCATION : settles
    RETURN ||--|{ RETURN_LINE : has
    SALE ||--o{ RETURN : "returned from"
    PURCHASE ||--o{ RETURN : "returned to"
    ITEM ||--o{ STOCK_MOVEMENT : moves
    LOCATION ||--o{ STOCK_MOVEMENT : at
    USER ||--o{ CHANGE_LOG : makes
    USER ||--o{ CASH_CLOSING : closes
```

Table columns and constraints are as listed in the SRS *Data requirements* section.

### 7.3 Indexes and views

- Indexes: `batches(item_id, received_at) WHERE bags_left > 0`, `sales(buyer_id, date)`, `purchases(party_id, date)`, `payments(buyer_id)`, `payments(party_id)`, `payment_allocations(sale_id)`, `payment_allocations(purchase_id)`, `stock_movements(item_id, location_id)`, `change_log(at)`, `sales(receipt_no)` unique.
- Views (created in Prisma migrations, used by report services): `v_stock_by_item`, `v_sale_dues`, `v_purchase_dues`, `v_buyer_balance`, `v_party_balance`, `v_profit_lines`. Plain views first; switch to materialized only if NFR-2 is missed.

### 7.4 Gaps found between PRD and SRS (to settle before writing `schema.prisma`)

| Gap | Proposed fix |
| --- | --- |
| PRD lists a *Stock adjustment* entity with reason and note; the SRS 20 tables have no place for the note | Add `note text` and `reason` to `stock_movements` (kinds `damaged`, `correction` already exist) – keeps 20 tables |
| Opening due / opening balance (PRD Buyer, Party) not in SRS columns | Store opening balances as entries: an "opening" sale/purchase dated go-live (INIT-2 marks them), so ledgers and FIFO dues work unchanged |
| Buyer return must restore the batches it was sold from (FR-RET-2) but `return_lines` has no batch link | Add `return_line_batches (return_line_id, batch_id, bags, unit_cost)` – makes 21 tables, or reuse `stock_movements.source_id` + a `batch_id` column |
| Damaged-bag cost for profit needs the batches consumed | Add nullable `batch_id` and `unit_cost` on `stock_movements` for outbound adjustment rows |

## 8. Security architecture

| Concern | Design |
| --- | --- |
| Passwords | argon2id (memory 19 MiB, t=2, p=1 or stronger), min 8 chars (NFR-9) |
| Sessions | 256-bit random token in `httpOnly; Secure; SameSite=Lax` cookie; only SHA-256 hash stored in `sessions`; 30-day expiry with sliding `last_seen_at`; deleted on logout, password reset or deactivation (FR-AUTH-1, 2) |
| Brute force | Per-account lock after 5 failures for 15 min; per-IP 10/min on `/auth/login` (SEC-6) |
| CSRF | Double-submit token: API sets a readable `csrf` cookie, the web app echoes it in `X-CSRF-Token` on every state-changing request (SEC-5) |
| Authorization | `requireAuth` on all routes but login and health; `requireRole('owner')` on owner routes; service-level checks for price, discount, closed day (SEC-1, 2) |
| Data minimisation | Separate `toOwnerDto` / `toStaffDto`; staff DTO types do not even have cost fields, so TypeScript blocks leaks; AT-11 asserts it |
| Input | zod schemas from `packages/shared` on every body and query (SEC-4) |
| SQL | Prisma only; raw SQL only via `$queryRaw` tagged templates (SEC-7) |
| Transport and headers | HTTPS only (HSTS), helmet, strict CSP (self + font), no CORS needed since SPA and API share an origin |
| Secrets | `.env` on server owned by the service user, never committed; `DATABASE_URL`, `SESSION_SECRET`, backup credentials |
| DB access | API connects as a least-privilege role (DML only); migrations run as a separate owner role |

## 9. Web app architecture

| Concern | Choice | Why |
| --- | --- | --- |
| Routing | React Router | 14 screens, role-guarded routes |
| Server state | TanStack Query | Caching, refetch after save, loading/error states |
| Forms | React Hook Form + zod resolver (shared schemas) | Same rules as API, live totals via `watch` |
| UI kit | Tailwind CSS + a few headless components | Large tap targets, 360 px layouts, small bundle |
| Language | `i18n/bn.ts` string map, `toBnDigits`, `formatTaka` (`৳ ১২,৫০০`), `formatDate` (১২ ডিসেম্বর ২০২৬) | NFR-5: no English on screen |
| Font | Self-hosted Noto Sans Bengali (woff2) | Same rendering on screen and every printer |
| PWA | Manifest + minimal service worker caching only static assets | Home-screen icon; no offline data (C-2) |
| Auth state | `GET /auth/me` on load; role in context; menu hides owner items | UI convenience only; API enforces |

**Live totals.** The web computes totals for display with the same `packages/shared/money` helpers. The API recomputes on save and ignores any totals sent (SEC-2).

**Printing.** Dedicated print routes (`/print/receipt/:id`, `/print/ledger/...`) render a print-only component and call `window.print()`. CSS `@page { size: 58mm auto }`, `80mm auto` or `A4` chosen from settings or per print. "Save as PDF" uses the browser's PDF printer (LED-3). No server-side PDF in v1.

## 10. Deployment architecture

```mermaid
flowchart TD
    subgraph VPS["Linux VPS (Ubuntu 24.04, 2 vCPU, 4 GB)"]
        NG["Nginx :443 (TLS, static SPA)"]
        SVC["systemd: amin-api (Node 22, port 3000, localhost only)"]
        PG[("PostgreSQL 16 (localhost only)")]
        TM["systemd timer: nightly backup 02:00 Asia/Dhaka"]
        NG --> SVC --> PG
        TM --> PG
    end
    TM --> OS["Off-server storage (object storage / second host)"]
    MON["Uptime monitor: GET /api/v1/health every 5 min"] --> NG
```

- **Ports:** only 22 (SSH key-only) and 80/443 open; Postgres and API bind to localhost.
- **Releases:** CI builds; deploy script copies the build, runs `prisma migrate deploy`, restarts `amin-api` (a few seconds of downtime is acceptable outside peak hours).
- **Backups:** `pg_dump -Fc` nightly, 14 days kept locally and off-server, encrypted at rest; restore drill before go-live and monthly after (NFR-8).
- **Environments:** `local` (Docker Compose Postgres), `staging` (same VPS, separate DB and subdomain, used during the parallel run), `production`.
- Hosting provider and budget remain an open issue (SRS Open issues); the design runs on any VPS.

## 11. Observability and operations

- **Logs:** pino JSON logs with request id, user id, route, status, duration; no passwords, tokens or cost data in logs. Rotated by journald.
- **Health:** `GET /api/v1/health` checks DB connectivity (NFR-7).
- **Consistency job (nightly):** compares `Σ batches.bags_left` with `Σ stock_movements` per item, and sums of allocations against payment amounts; mismatches are logged and shown to the owner.
- **Error alerts:** 5xx rate and failed backups notify the developer (email or Telegram bot).

## 12. Testing strategy

| Level | Tooling | Covers |
| --- | --- | --- |
| Unit | Vitest | money helpers, FIFO engine, allocation engine, Bangla formatters |
| Integration | Vitest + Supertest + real Postgres (Docker / CI service) | every service rule, BR-1 to BR-10, AT-1 to AT-11, role serializers, closed-day guard |
| Concurrency | Integration tests firing parallel requests | last-bag race, double payment, gap-free receipt numbers |
| End-to-end | Playwright on mobile viewport (360 px) | key flows: sale with part payment, payment, closing, print preview |
| Manual | Real printers | AT-12 on 58 mm, 80 mm, A4 |

CI (GitHub Actions): lint → typecheck → unit → integration (Postgres service) → build web and API. Merge only when green (NFR-12).

## 13. Architecture decisions

| ID | Decision | Alternatives rejected | Reason |
| --- | --- | --- | --- |
| ADR-1 | Modular monolith, single API | Microservices, serverless | Tiny scale; one transaction boundary is the main correctness tool |
| ADR-2 | Self-built Express + Prisma + Postgres | Supabase, Firebase | Owner's constraint C-4; full control of rules and cost data |
| ADR-3 | Server-side sessions in cookies | JWT in localStorage | Instant revocation on deactivate/reset; no token in JS reach |
| ADR-4 | Derived stock and balances from movements | Stored balance columns | Traceability (PRD Data model); balances cannot drift |
| ADR-5 | FIFO takes stored per sale line | Recompute cost on the fly | Past profit stays stable; fast reports |
| ADR-6 | Advance = unallocated payment remainder | Separate advance ledger | One source of truth for money in/out |
| ADR-7 | Row locks + advisory lock in transactions | Serializable isolation with retries | Predictable, simple, enough for 10 users |
| ADR-8 | Browser print with CSS page sizes | ESC/POS drivers, server PDFs | Works with any printer through the dialog; no native code |
| ADR-9 | Monorepo with shared zod package | Separate repos | Same validation and types on both sides |

## 14. Risks

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Bangla font prints badly on a cheap thermal printer | Unreadable receipts | Test target printer early (Phase 2); fall back to printing receipt as an image |
| Edits of old entries cascade FIFO changes | Profit shifts, confusion | Reverse-then-reapply only touches the edited entry's takes; restrict edits on closed days |
| Single VPS failure | Downtime, data loss | Off-server nightly backups, documented restore under 1 hour |
| Staff forget to record during parallel run | Mismatch at go-live gate | Owner evening comparison; due list and closing used daily |
| Prisma `BigInt` JSON serialization | Runtime errors | Global serializer converts `bigint` to number (safe below 2^53 paisa) |
