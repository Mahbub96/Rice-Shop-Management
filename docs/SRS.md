# Amin Traders: Software requirements specification (SRS)

12 December 2026 · Mahbub

> Online version (editable, with comments): https://claude.ai/artifact/422rZVmMXaiJ6b6ximbgNN

## Introduction

This SRS defines how the Amin Traders rice shop app must behave, in enough detail to build and test version 1. It turns the product requirements into testable system requirements.

**Purpose.** Developers build from this document and testers write test cases from it. The owner signs it off before build starts.

**Scope.** A Bangla web app for one rice shop: items and stock, purchases, sales, payments and dues, returns, ledgers, daily summary and cash closing, owner-only profit, receipt printing, a change log, and opening data. Out of scope: SMS reminders, shop expenses, online payment integration, loose rice by weight, multiple shops, offline mode.

**Reference.** [Amin Traders: Product requirements (PRD)](PRD.md). PRD requirement IDs (SAL-1, PAY-4, and so on) are cited beside each SRS requirement.

**Conventions.** "Must" is mandatory for v1. "Should" is wanted but can slip. IDs take the form FR-\<module\>-\<number\>, BR-\<number\> for business rules and NFR-\<number\> for quality requirements.

**Definitions**

| Term | Meaning |
| --- | --- |
| Item | One rice brand in one bag size, such as Miniket 50 kg |
| Party | A supplier the shop buys rice from |
| Buyer | A customer the shop sells rice to |
| Due | Money still owed on a sale (buyer to shop) or on a purchase (shop to party) |
| Advance | Money paid ahead, held as a credit against future sales or purchases |
| Batch | The bags of one item received in one purchase line, with their unit cost |
| FIFO | First in, first out: sold bags take the cost of the oldest batch still in stock |
| Godown | A storage place other than the shop |
| Closing | The end-of-day cash count, compared with the app's expected cash |
| Soft delete | An entry marked deleted and hidden from normal screens but kept in the database |

## System overview

The app is fully self-built: a React web app talks to a Node.js API (Express, TypeScript), which uses Prisma to reach PostgreSQL. No backend-as-a-service is used; the API enforces every rule, not the screen.

```mermaid
flowchart LR
    U["<b>Owner and staff</b><br/>Phone or computer browser"] --> W["<b>Web app (React + Vite)</b><br/>Bangla screens, PWA<br/>Print: 58 mm, 80 mm, A4<br/>JSON over HTTPS to the API"]
    W --> PR["<b>Receipt or A4 printer</b><br/>browser print dialog"]
    subgraph S["Own server: Linux, Nginx, HTTPS"]
        A["<b>Express API: auth middleware</b><br/>session cookie, role check, zod"] --> SV["<b>Services</b><br/>sale, purchase, payment, return<br/>rule checks and change log<br/>one transaction per save"]
        SV --> PO["<b>Prisma ORM</b><br/>typed queries, migrations"]
        PO --> DB[("<b>PostgreSQL</b><br/>21 tables")]
        DB --> BK["<b>Backups</b><br/>nightly pg_dump"]
    end
    W --> A
```

Every request passes the API's login and role checks first. Each write runs in a service that applies the business rules and writes the change log inside one Prisma transaction. A nightly job dumps the database to off-server storage.

## Users, environment and constraints

Two user classes use the app from a phone or computer browser at the shop.

| User class | Typical device | Frequency | Main tasks |
| --- | --- | --- | --- |
| Owner | Phone and desktop | Daily | Prices, discount limit, profit, change log, closing review, all staff tasks |
| Staff | Android phone | Many times a day | Sales, purchases, payments, returns, cash closing |

**Operating environment**

- Client: current Chrome on Android 10 or later, and current Chrome, Edge or Firefox on desktop.
- Server: Node.js 22 LTS running the API (Express, TypeScript, Prisma ORM) and PostgreSQL 16, on a Linux server behind Nginx with HTTPS.
- Front end: a React + Vite single-page app (TypeScript), served as static files by Nginx, installable as a home-screen shortcut (PWA).
- Printer: a 58 or 80 mm receipt printer reachable from the browser print dialog, or any A4 printer.

**Constraints**

- C-1: All user-facing text is Bangla; amounts and dates use Bangla digits.
- C-2: The app needs an internet connection; it does not work offline.
- C-3: Money is stored as whole paisa (integer); bag counts are whole numbers.
- C-4: All code is self-written. No Supabase, Firebase or other backend-as-a-service. The ORM is Prisma and the database is PostgreSQL; schema changes go only through Prisma Migrate.
- C-5: Payment methods are recorded only; no calls to bank, bKash or Nagad systems.

**Assumptions**

- A-1: The shop has reliable internet during working hours.
- A-2: One shop, one storage location ("Shop") at launch.
- A-3: Time zone is Asia/Dhaka (UTC+6); a business day runs from 00:00 to 23:59 local time.
- A-4: Fewer than 10 user accounts, 100 items and 2,000 buyers and parties.

## Functional requirements

Every write below runs as one database transaction: either all its rows, stock movements and balance effects are saved, or none are.

### Authentication and users

- FR-AUTH-1 (must): Users sign in with phone number or email and a password, checked by the API's own login. Passwords are hashed with argon2id. A successful login creates a server-side session (30 days) sent as an httpOnly, Secure cookie. After 5 failed attempts the account locks for 15 minutes.
- FR-AUTH-2 (must): Only the owner creates, deactivates, resets passwords for and assigns roles to users. Deactivating a user or resetting their password ends all their sessions. A deactivated user cannot sign in; their past entries stay.
- FR-AUTH-3 (must): Every entry stores the signed-in user as its creator. *PRD: Users and permissions.*

### Items and stock

- FR-ITEM-1 (must): The owner adds an item with brand (text, required), bag size in kg (positive number, required) and selling price per bag. Brand + size must be unique. *ITEM-1, ITEM-2*
- FR-ITEM-2 (must): Only the owner changes the selling price. The change is logged with old and new price; past sales keep their own price.
- FR-ITEM-3 (must): An item with stock or history cannot be deleted, only marked inactive. Inactive items do not appear in new entries.
- FR-ITEM-4 (must): Stock per item and location = sum of its stock movements. The stock screen shows bags in stock per item, sorted by brand.
- FR-ITEM-5 (must): A stock adjustment records item, bags (whole number, non-zero), reason (Damaged or Count correction) and note. A damaged adjustment removes bags from the oldest batches and books their cost as a loss. *ITEM-5*
- FR-ITEM-6 (must): Saving a sale or a return to a party is refused when the bags exceed stock; the message shows the bags available. *ITEM-7*

### Purchases

- FR-PUR-1 (must): Input: party (required), date (default today), one or more lines of item, bags (≥ 1) and buying price per bag (> 0), optional transport cost, labour cost and note.
- FR-PUR-2 (must): Input: amount paid now (0 to total) and method; or "use advance" up to the party's advance balance.
- FR-PUR-3 (must): On save, each line creates a stock batch (item, bags, unit cost) and a +bags stock movement; the unpaid amount becomes a due to the party. *PUR-1 to PUR-5*
- FR-PUR-4 (must): Output: confirmation with total, paid and due; party balance updated.

### Sales

- FR-SAL-1 (must): Input: buyer (required, or "Walk-in" for full cash sales), date (default today), one or more lines of item, bags (≥ 1) and price per bag.
- FR-SAL-2 (must): Price pre-fills from the item's selling price. The price field is editable for the owner and read-only for staff. *SAL-2*
- FR-SAL-3 (must): Discount in taka per sale; for staff the app refuses a discount above the owner's limit. *SAL-3*
- FR-SAL-4 (must): Optional delivery: on/off, delivery charge (≥ 0) and address.
- FR-SAL-5 (must): Payment: amount paid now and method, or "use advance"; optional promised date when a due remains. A walk-in sale must be paid in full.
- FR-SAL-6 (must): On save, the app assigns a receipt number (yearly sequence, for example 2027-00125), takes bags from the oldest batches (BR-3), writes −bags stock movements, and records the due.
- FR-SAL-7 (must): After save, the app shows Print receipt, New sale and Home. *SAL-8*

### Payments and dues

- FR-PAY-1 (must): Input: buyer or party, amount (> 0), method (Cash, Bank, bKash, Nagad, Cheque), optional reference and note, and apply to: a chosen sale or purchase, or the total balance.
- FR-PAY-2 (must): Applied to the total balance, the amount is split oldest due first (BR-4). Any excess becomes advance. *PAY-3 to PAY-5*
- FR-PAY-3 (must): The due list shows each buyer with a due: name, phone, total due, oldest due date, days since, promised date (red when passed). Sort by amount or age; search by name or phone. *PAY-6*
- FR-PAY-4 (must): A party list shows the same for what the shop owes. *PAY-7*

### Returns

- FR-RET-1 (must): Buyer return input: buyer, original sale (optional), item, bags (≤ bags sold on that sale less earlier returns, when a sale is chosen), value per bag (default the sale price), and settlement: Reduce due, Cash refund or Keep as advance.
- FR-RET-2 (must): A buyer return adds +bags back to stock at the cost they were sold from.
- FR-RET-3 (must): A return to a party removes bags from that purchase's batch when chosen, otherwise from the oldest batch, and reduces what the shop owes or creates a refund due from the party. *RET-1 to RET-4*

### Ledgers

- FR-LED-1 (must): A buyer ledger lists opening balance, sales, payments and returns with date, description, debit, credit and running balance, for a chosen date range (default: last 3 months).
- FR-LED-2 (must): The party ledger works the same way for purchases, payments and returns.
- FR-LED-3 (must): A ledger prints on A4 or the receipt printer and can be saved as PDF. *LED-1 to LED-3*

### Daily summary and cash closing

- FR-DAY-1 (must): For a chosen date, the summary shows the figures in BR-6. Default date: today.
- FR-DAY-2 (must): Cash closing shows opening cash (last closing's counted cash), cash in, cash out and expected cash. The user enters counted cash and a note; the app saves the difference. *DAY-2*
- FR-DAY-3 (must): After a day is closed, only the owner can add, edit or delete entries dated that day. The owner can reopen a day; reopening is logged.

### Profit

- FR-PRO-1 (must): The owner sees profit for a date range, in total and per item, computed by BR-5. Staff never receive this data. *PRO-1 to PRO-5*

### Change log and deleted entries

- FR-LOG-1 (must): Every edit, delete and restore writes a log row with table, entry, action, old value, new value, user and time. The API's service layer writes it inside the same transaction as the change, so no change is saved without its log row. *LOG-1*
- FR-LOG-2 (must): Delete is soft: the entry is hidden and its stock and balance effects are reversed. The owner can see deleted entries and restore them. *LOG-2, LOG-3*
- FR-LOG-3 (must): A deleted sale or purchase cannot be restored if the stock it needs is no longer there; the message says why.
- FR-LOG-4 (must): Editing an entry is done as reverse-then-reapply, so stock, FIFO cost and balances stay right.

### Opening data

- FR-INIT-1 (must): The owner enters opening stock per item (bags and unit cost), opening due per buyer and opening balance per party, dated the go-live date. *INIT-1, INIT-2*
- FR-INIT-2 (should): Opening data can be imported from a CSV file with one row per item, buyer or party.

## Business rules and calculations

All figures are computed by the API from entries (Prisma queries or PostgreSQL views), never typed in, so every number on a screen can be traced to its entries.

**BR-1 Sale total.** For each sale:

```
total = Σ (bags × price) − discount + delivery charge
```

The sale due = total − paid now − advance used − later payments allocated − returns set against due. A purchase uses the same pattern with transport and labour shown separately, not added to the party's due unless the party charged them (see Open issues).

**BR-2 Balances.** Buyer balance = opening due + sale totals − payments − return credits. A positive balance is a due; a negative balance is an advance. Party balance mirrors this.

**BR-3 FIFO cost.** A sale line takes bags from the item's batches in order of purchase date, then entry time. Its cost = sum over batches taken of bags × unit cost. The batches and bags taken are saved on the sale line, so editing a later purchase price does not silently change past profit.

**BR-4 Payment allocation.** A payment on the total balance pays the oldest open due first (by sale date, then receipt number), fully, before the next. Each split is saved as an allocation row. Leftover money becomes advance.

**BR-5 Profit.** For a date range:

```
profit = Σ net sales − Σ FIFO cost of bags sold − Σ cost of damaged bags ± returns
```

Sales are net of discount and include delivery charge. Transport and labour per bag = (transport + labour) ÷ bags on that purchase, added to each batch's unit cost, so it is already inside the FIFO cost. Buyer returns reverse the sale value and its cost; returns to a party reverse the cost.

**BR-6 Daily summary.** For a date: total sales; cash sales (paid now in cash); due payments received (payments on earlier dues, by method); new due given; total due outstanding at day end; bags left per item; money spent on stock (purchase totals with transport and labour).

**BR-7 Expected cash.** Expected cash = opening cash + cash received (sales paid in cash, buyer payments in cash) − cash paid out (party payments in cash, cash refunds). Only the Cash method counts; bank, bKash, Nagad and cheque do not.

**BR-8 Discount limit.** Staff discount ≤ owner's limit, checked by the API on save, not only on screen.

**BR-9 Rounding.** Amounts are stored in paisa and shown in whole taka; totals add stored values, so rounding never builds up.

**BR-10 Receipt numbers.** Numbers run per calendar year without gaps; a deleted sale keeps its number, shown as deleted to the owner.

## Sale flow

A sale is saved only when all four checks pass; otherwise nothing is written and the user sees why.

```mermaid
flowchart LR
    F["Fill in the sale"] --> C["Confirm summary"]
    C --> K["<b>API checks</b><br/>role and price<br/>discount limit<br/>enough stock<br/>day not closed"]
    K --> D{"All pass?"}
    D -- yes --> S["<b>Save all at once</b><br/>sale, lines, FIFO cost<br/>stock, payment, due<br/>receipt number"]
    S --> P["Offer receipt print"]
    D -- no --> R["<b>Refuse, nothing saved</b><br/>message in Bangla"]
    R -- fix and try again --> F
```

The API runs these checks inside the save transaction, after locking the item's stock rows, so two staff selling the last bags at once cannot both succeed. Purchases, payments and returns follow the same pattern through their own services.

## Data requirements

The data lives in 21 PostgreSQL tables, each defined as a Prisma model in schema.prisma and created by Prisma Migrate. Every entry table also has id (UUID), created_by, created_at, updated_at and deleted_at (null unless soft-deleted). Money columns are Prisma BigInt holding paisa.

| Table (Prisma model) | Key columns and types | Constraints |
| --- | --- | --- |
| users (User) | name text, phone text, email text, password_hash text, role enum(owner, staff), active bool, failed_logins int, locked_until timestamptz | phone and email each unique when set |
| sessions (Session) | user_id, token_hash text, expires_at timestamptz, user_agent text, last_seen_at timestamptz | token_hash unique; deleted on logout |
| settings (Setting) | shop_name text, address text, phone text, staff_discount_limit bigint, default_print enum(receipt58, receipt80, a4) | Single row |
| items (Item) | brand text, bag_kg decimal(6,2), sell_price bigint, active bool | unique(brand, bag_kg); bag_kg > 0 |
| locations (Location) | name text | "Shop" seeded |
| buyers (Buyer) | name text, phone text, address text | phone unique when set |
| parties (Party) | name text, phone text, address text | phone unique when set |
| purchases (Purchase) | party_id, date date, kind enum(normal, opening), opening_amount bigint, transport bigint, labour bigint, note text | transport, labour ≥ 0; opening rows have no lines and carry the opening payable in opening_amount |
| purchase_lines (PurchaseLine) | purchase_id, item_id, bags int, unit_price bigint | bags ≥ 1; unit_price > 0 |
| batches (Batch) | purchase_line_id or opening, item_id, location_id, bags_in int, bags_left int, unit_cost bigint, received_at timestamptz | unit_cost includes transport and labour share; bags_left ≥ 0 |
| sales (Sale) | receipt_no text, buyer_id (null for walk-in), date, kind enum(normal, opening), opening_amount bigint, discount bigint, delivery bool, delivery_charge bigint, address text, promised_date date | receipt_no unique when set (null for opening rows); walk-in must be fully paid; opening rows have no lines and carry the opening due in opening_amount |
| sale_lines (SaleLine) | sale_id, item_id, bags int, unit_price bigint | bags ≥ 1 |
| sale_line_batches (SaleLineBatch) | sale_line_id, batch_id, bags int, unit_cost bigint | FIFO record (BR-3) |
| payments (Payment) | counterparty enum(buyer, party), buyer_id or party_id, date, amount bigint, method enum(cash, bank, bkash, nagad, cheque), reference text, direction enum(in, out) | amount > 0; exactly one of buyer_id, party_id |
| payment_allocations (PaymentAllocation) | payment_id, sale_id or purchase_id, amount bigint | sum ≤ payment amount |
| returns (Return) | type enum(from_buyer, to_party), buyer_id or party_id, sale_id or purchase_id, date, settlement enum(reduce_due, cash, advance) | Has return lines |
| return_lines (ReturnLine) | return_id, item_id, bags int, unit_value bigint | bags ≤ returnable bags |
| return_line_batches (ReturnLineBatch) | return_line_id, batch_id, bags int, unit_cost bigint | Batches bags went back into (buyer return) or came out of (return to party) |
| stock_movements (StockMovement) | item_id, location_id, batch_id (nullable), bags int (+/−), unit_cost bigint (nullable), kind enum(purchase, sale, return_in, return_out, damaged, correction, opening), source_id, note text | bags ≠ 0; damaged and correction rows are the stock adjustments (note holds the reason text); outbound adjustment rows carry batch_id and unit_cost for profit |
| cash_closings (CashClosing) | date date, opening bigint, expected bigint, counted bigint, difference bigint, note, closed_by, reopened bool | unique(date) |
| change_log (ChangeLog) | table_name, record_id, action enum(edit, delete, restore, reopen), old jsonb, new jsonb, user_id, at timestamptz | Insert only; the API never updates or deletes it |

**Opening balances (INIT-1, INIT-2).** An opening buyer due is stored as a sale with kind = opening and the amount in opening_amount; an opening party payable is a purchase with kind = opening. An opening advance (buyer or party) is stored as an unallocated payment dated the go-live date. Opening stock is a batch with no purchase line plus an "opening" stock movement. This keeps ledgers, dues and FIFO working with no special cases.

Derived figures (bags per item, buyer and party balances, open dues with age, daily summary, profit by item) are computed by API report services, using PostgreSQL views added through Prisma migrations where a query is heavy. Foreign keys use explicit relations in the Prisma schema; batches, sales and payments carry indexes on item_id, buyer_id, party_id and date.

## Access control

Permissions are enforced in the API on every request: a session check, then a role check, then the service's own rule checks. Hiding a button on screen is never the only protection.

| Resource | Owner | Staff |
| --- | --- | --- |
| Sales, purchases, payments, returns, adjustments | Create, edit, delete | Create, edit, delete (logged); not on a closed day |
| Sale price field | Any value | Must equal the item's selling price |
| Discount | Any value | ≤ staff_discount_limit |
| Items: selling price | Edit | Read |
| Batch unit cost, FIFO cost on sale lines | Read | Never in any response |
| Purchase entry (buying price) | Read, write | Create entries; access to past purchase prices is an open issue |
| Profit report endpoints | Read | 403 Forbidden |
| Change log, deleted entries, restore | Read, restore | 403 Forbidden |
| Users and settings | Edit | Read own profile, change own password |
| Cash closing | Close and reopen any day | Close today only |

- SEC-1: Every route under /api/v1 except login passes requireAuth middleware, which loads the user from the session cookie and rejects inactive users. Owner-only routes add requireRole('owner').
- SEC-2: Each service re-checks price, discount, stock and closed-day rules inside the save transaction and never trusts values sent by the browser, such as totals or cost.
- SEC-3: Responses are shaped by role-specific serializers; staff serializers leave out cost and profit fields entirely (tested by AT-11).
- SEC-4: Every request body and query is validated with zod schemas shared by the API and the web app; invalid input gets a 400 with a Bangla message.
- SEC-5: Session tokens are 256-bit random values stored only as a hash. Cookies are httpOnly, Secure and SameSite=Lax; state-changing requests also need a CSRF token.
- SEC-6: Login is rate-limited to 10 attempts a minute per IP address. Helmet security headers and HTTPS only.
- SEC-7: Database access goes only through Prisma's parameterised queries; any raw SQL uses Prisma's tagged template, never string building.

Staff enter buying prices when recording purchases (PRD PUR-1). Whether staff may see purchase history with prices is an open issue.

## External interfaces

The user interface has 14 screens; the home screen leads to the four daily tasks in one tap.

| Screen | Who | Main content |
| --- | --- | --- |
| Sign in | All | Phone or email, password |
| Home | All | Four large buttons: New sale, New purchase, Receive payment, Today's summary; menu for the rest |
| New sale | All | Buyer search, item lines, discount, delivery (folded), payment, promised date (folded), live totals |
| New purchase | All | Party search, item lines, transport and labour (folded), payment |
| Receive or make payment | All | Buyer or party, amount, method, reference, apply to sale or total |
| Return | All | Buyer or party, source entry, item, bags, value, settlement |
| Due list | All | Buyers with dues, sort and search, tap to open ledger |
| Buyer and party ledgers | All | Entries with running balance, date range, print |
| Stock | All | Bags per item; stock adjustment button |
| Today's summary and closing | All | BR-6 figures, cash count, difference, close day |
| Profit | Owner | Date range, total and per item |
| Change log | Owner | Filter by user, date, entry type; deleted entries and restore |
| Items, buyers, parties | All (prices owner only) | Add, edit, deactivate |
| Settings and users | Owner | Shop details, discount limit, printer size, users and roles |

**UI rules.** Every save and delete opens a confirmation with a one-line summary in Bangla. Optional fields stay folded. Buyer, party and item fields search as you type. Layout works from 360 px wide.

**Receipt.** Prints through the browser print dialog with CSS page sizes for 58 mm, 80 mm and A4. Content: shop name, address and phone; receipt number, date and time; buyer name and phone; lines of item, bags, price and amount; discount; delivery charge; total; paid and method; this sale's due; staff name. All in Bangla with an embedded Bangla font (for example Noto Sans Bengali) so it prints the same on every printer.

**Ledger print.** A4 or receipt width: header with shop and buyer or party, date range, opening balance, entries, closing balance.

**Software interfaces.** The web app calls the API over HTTPS with JSON, a REST API versioned under /api/v1. The API reaches PostgreSQL only through Prisma Client. Errors return a status code and a Bangla message. There are no outside services in v1.

**API endpoints**

| Area | Endpoints | Who |
| --- | --- | --- |
| Auth | POST /auth/login, POST /auth/logout, GET /auth/me, POST /auth/password | All |
| Items and stock | GET, POST /items; PATCH /items/:id; PATCH /items/:id/price; GET /stock; POST /stock-adjustments | Price change: owner |
| Buyers and parties | GET, POST /buyers and /parties; PATCH /buyers/:id and /parties/:id | All |
| Purchases | POST /purchases; GET, PATCH, DELETE /purchases/:id | All |
| Sales | POST /sales; GET, PATCH, DELETE /sales/:id; GET /sales/:id/receipt | All |
| Payments | POST /payments; DELETE /payments/:id | All |
| Returns | POST /returns; DELETE /returns/:id | All |
| Dues and ledgers | GET /dues/buyers, /dues/parties; GET /ledgers/buyers/:id, /ledgers/parties/:id with from and to | All |
| Daily summary | GET /summary/daily?date; POST /closings; POST /closings/:date/reopen | Reopen: owner |
| Profit | GET /reports/profit?from&to&item | Owner |
| Change log | GET /audit-log; POST /:entity/:id/restore | Owner |
| Admin | GET, PATCH /settings; GET, POST, PATCH /users; POST /opening-balances | Owner |
| Health | GET /health | Public |

## Non-functional requirements

Each quality requirement has a target that a tester can measure.

| ID | Area | Requirement | How it is checked |
| --- | --- | --- | --- |
| NFR-1 | Performance | First load under 3 s, later screens under 2 s on a 4G phone | Lighthouse on a mid-range Android phone |
| NFR-2 | Performance | Saving a sale returns in under 1 s for up to 10 lines | Timed test with 50,000 sales in the database |
| NFR-3 | Usability | A new staff user records a sale with part payment after 15 minutes of training, without help | Observed test with 2 shop staff |
| NFR-4 | Usability | Regular sale in under 1 minute, including print | Timed test |
| NFR-5 | Language | No English text on any screen, message or print, apart from brand names typed by users | Screen-by-screen review |
| NFR-6 | Reliability | Saves are all-or-nothing; no half-saved sale or payment | Kill the connection mid-save in tests |
| NFR-7 | Availability | 99.5% monthly during 08:00 to 22:00 Bangladesh time | Uptime monitor calling GET /api/v1/health every 5 minutes |
| NFR-8 | Data safety | Nightly pg_dump kept 14 days and copied off the server; restore tested once before go-live | Restore drill |
| NFR-9 | Security | Passwords at least 8 characters, hashed with argon2id; HTTPS only; role checks in API middleware (SEC-1 to SEC-7) | Test with a staff token against owner-only data |
| NFR-10 | Audit | 100% of edits, deletes, restores and day reopens appear in the change log | Automated test per entry type |
| NFR-11 | Compatibility | Works in current Chrome on Android 10+, and Chrome, Edge and Firefox on desktop | Test matrix |
| NFR-12 | Maintainability | TypeScript throughout; business rules live in API service modules with automated tests for BR-1 to BR-10 against a test PostgreSQL database; schema changes only through Prisma Migrate | Test suite in CI |

## Acceptance tests and traceability

These key tests must pass before go-live. Each traces to an SRS requirement and its PRD source.

| Test | Steps | Expected result | SRS | PRD |
| --- | --- | --- | --- | --- |
| AT-1 Part-paid sale | Stock 20 bags; sell 10 at 2,500 tk, discount 200, paid 20,000 cash | Total 24,800; due 4,800; stock 10; receipt prints | FR-SAL-1 to 7, BR-1 | SAL-1 to SAL-8 |
| AT-2 Short stock | Stock 5 bags; try to sell 6 | Save refused; message shows 5 available | FR-ITEM-6 | ITEM-7 |
| AT-3 Staff price lock | Staff opens new sale | Price field read-only; direct API call with another price refused | FR-SAL-2, SEC-2 | SAL-2 |
| AT-4 Discount limit | Limit 100; staff enters 150 | Save refused with limit shown | FR-SAL-3, BR-8 | SAL-3 |
| AT-5 Oldest due first | Dues 3,000 (1 Dec) and 5,000 (5 Dec); pay 4,000 on total | 1 Dec cleared; 5 Dec left at 4,000 | FR-PAY-2, BR-4 | PAY-4 |
| AT-6 Overpayment | Due 1,000; pay 1,500 | Due 0; advance 500 | FR-PAY-2 | PAY-5 |
| AT-7 FIFO cost | Buy 10 at 2,000 then 10 at 2,200; sell 15 | Cost 10 × 2,000 + 5 × 2,200 = 31,000 | BR-3 | PRO-3 |
| AT-8 Buyer return | Return 2 bags from AT-1, reduce due | Stock +2; due 4,800 − 5,000 → advance 200 | FR-RET-1, FR-RET-2 | RET-1 to RET-4 |
| AT-9 Cash closing | Expected 12,000; counted 11,800 | Difference −200 saved; staff cannot edit that day | FR-DAY-2, FR-DAY-3 | DAY-2 |
| AT-10 Delete and restore | Staff deletes a sale; owner restores it | Stock and due reversed then restored; 2 log rows | FR-LOG-1, FR-LOG-2 | LOG-1 to LOG-3 |
| AT-11 Profit hidden | Staff session calls the profit endpoint and opens a sale | Profit returns 403; the sale response has no cost fields | SEC-1, SEC-3, FR-PRO-1 | Users and permissions |
| AT-12 Bangla print | Print AT-1 on 58 mm, 80 mm and A4 | Bangla text and digits print correctly on all three | Receipt interface | PRT-1, PRT-2 |

AT-1 total: 10 × 2,500 − 200 = 24,800 taka.

## Open issues

The SRS uses the default shown for each issue below until the owner decides otherwise.

| Issue | Default used in this SRS | Affects |
| --- | --- | --- |
| Hosting for the API and database | One Linux VPS with Nginx, Node.js and PostgreSQL; backups copied to separate storage | Operating environment, NFR-7, NFR-8 |
| Form of the staff discount limit | Taka per sale | FR-SAL-3, BR-8 |
| Staff edits and deletes: approval or log only | Log only | FR-LOG-1 |
| Staff editing earlier days | Allowed until the day is closed | FR-DAY-3 |
| Walk-in sales without a buyer record | Allowed, cash only | FR-SAL-1, FR-SAL-5 |
| Splitting transport and labour | Equally per bag | BR-5 |
| Transport and labour paid to the party or to others | Paid to others; not part of the party due | BR-1 |
| Bounced cheque | Owner deletes the payment, which reverses it and is logged | FR-LOG-2 |
| Previous due on the receipt | Shown as one line under this sale's due | Receipt interface |
| Staff access to past purchase prices | No access | Access control |
| Receipt printer model | Generic 58 or 80 mm via the print dialog | Receipt interface, AT-12 |
| Number of staff accounts at launch | Up to 5 | A-4 |
