# Amin Traders: Product requirements (PRD)

12 December 2026 · Mahbub

> Online version (editable, with comments): https://claude.ai/artifact/KNpSLs33QmcEX9rBp5Ld7m

## Overview

Amin Traders will replace its pen-and-paper books with a simple Bangla web app for buying, selling, stock and dues of rice. The app runs in a browser on phone and computer; the shop has reliable internet.

**Problem.** Sales, purchases, stock and dues live in paper books. Totals, who owes what, and how much stock is left are worked out by hand, which is slow and error-prone.

**Goals for version 1**

- Record every sale, purchase, payment and return in the app instead of on paper.
- Know stock of each rice item and the dues of each buyer and party at any moment.
- Close each day with a summary and a cash count.
- Show the owner rice profit.

**Success measures**

| Measure | Target |
| --- | --- |
| Paper book retired | No paper entries 4 weeks after go-live |
| Time to record a sale | Under 1 minute for a regular buyer |
| Stock accuracy | App count matches physical count at monthly check |
| Daily closing | Cash closing done every working day |
| Due follow-up | Due list used daily to collect payments |

## Users and permissions

The app has two roles, Owner and Staff, and every person signs in with their own login.

**Owner.** Runs the shop, sets prices and discount limits, reviews profit and the change log. Comfortable with apps but not technical.

**Staff.** Records daily sales, purchases and payments at the counter, mostly on a phone.

| Action | Owner | Staff |
| --- | --- | --- |
| Record sale, purchase, payment, return | Yes | Yes |
| Sell on due | Yes | Yes |
| Give discount | Any amount | Up to the owner's limit |
| Edit or delete entries | Yes | Yes (logged) |
| Change selling price | Yes | No |
| View profit | Yes | No |
| View change log and deleted entries | Yes | No |
| Manage users, items, discount limit | Yes | No |

Rules:

- PERM-1: Staff cannot see buying cost or profit on any screen, report or print.
- PERM-2: A staff discount above the owner's limit is blocked with a clear message.
- PERM-3: The owner sets the staff discount limit in taka per bag or per sale (see Open questions).

## Scope

Version 1 covers the full rice trade cycle for one shop; reminders and shop expenses wait for a later version.

| In version 1 | Not in version 1 |
| --- | --- |
| Rice items (brand + bag size) and stock | SMS due reminders |
| Purchases from parties, with party dues and advances | Shop expenses (rent, salary, utilities) |
| Sales to buyers, with discounts, delivery and dues | Online payment integration (bKash, Nagad, bank APIs) |
| Payments in cash, bank, bKash, Nagad, cheque (recorded only) | Loose rice sold by weight |
| Returns from buyers and to parties | Multiple shops or branches |
| Buyer and party ledgers, printable | Offline mode |
| Daily summary and cash closing | |
| Rice profit report (owner only) | |
| Receipt printing (small printer and A4) | |
| Change log and deleted-entry view | |
| Starting data entry from the paper book | |

Godowns: v1 has one storage place, but the data model carries a location on every stock movement so godowns can be added later without migration.

## Functional requirements

Each requirement has an ID for tracking in development and testing. Items marked (proposed) come from the draft and need the owner's sign-off.

### Rice items and stock

- ITEM-1: An item is a brand plus a bag size (for example, Miniket 50 kg). The owner can add any brand and any size.
- ITEM-2: Each item has a current selling price, set by the owner only.
- ITEM-3: Stock is counted in whole bags only; no fractional bags.
- ITEM-4: Stock changes only through purchases, sales, returns and stock adjustments.
- ITEM-5: A damaged bag is recorded as a stock adjustment with item, bag count, reason and date. It reduces stock and counts as a loss in profit.
- ITEM-6: Every stock movement carries a storage location; v1 has one location, "Shop".
- ITEM-7 (proposed): A sale that needs more bags than are in stock is blocked with a message showing the bags available.

### Purchases from parties

- PUR-1: A purchase records party, date, and one or more lines of item, bags and buying price per bag.
- PUR-2: Transport cost and labour cost are optional per purchase.
- PUR-3: Payment at purchase can be full, part, none (on due), or taken from an advance already paid to the party.
- PUR-4: The shop can pay a party in advance, before any purchase.
- PUR-5: The app keeps a running balance per party: what the shop owes, or the advance it holds.

### Sales to buyers

- SAL-1: A sale records buyer, date, and one or more lines of item, bags and selling price per bag.
- SAL-2: The price pre-fills from the item's selling price. Owner can change it per sale; staff cannot.
- SAL-3: Discount can be given per sale, within the staff limit for staff.
- SAL-4: Delivery is optional; when chosen, a delivery charge and address can be entered.
- SAL-5: Payment can be full, part, none (on due), or from the buyer's advance.
- SAL-6: A promised payment date is optional on any sale with a due.
- SAL-7: A walk-in buyer can be sold to with cash and no due, without creating a buyer record.
- SAL-8: After saving, the app offers to print a receipt.

Acceptance: a staff user records a 10-bag sale to a regular buyer with part payment, and prints the receipt, in under 1 minute.

### Payments and dues

- PAY-1: Payment methods are cash, bank, bKash, Nagad and cheque. They are recorded only; no online integration. Bank, bKash, Nagad and cheque take an optional reference number.
- PAY-2: A buyer can have any number of open dues; there is no maximum.
- PAY-3: A payment can be applied to one chosen sale, or to the total balance.
- PAY-4: A payment on the total balance clears the oldest due first, then the next.
- PAY-5: A payment larger than the total due is kept as the buyer's advance.
- PAY-6: The due list shows each buyer with total due, oldest due date, days overdue and promised date, sortable by amount or age.
- PAY-7: Payments to parties follow the same rules in the other direction.

### Returns

- RET-1: A buyer return records the original sale (when known), item, bags and the refund value per bag.
- RET-2: A return to a party records the original purchase (when known), item, bags and value per bag.
- RET-3: A return adds bags back to stock (buyer return) or removes them (return to party).
- RET-4: The return value can be deducted from the due, refunded in cash, or kept as advance.

### Buyer and party ledgers

- LED-1: Each buyer has a ledger listing sales, payments, returns and the running balance, newest first on screen.
- LED-2: Each party has the same ledger for purchases, payments and returns.
- LED-3: A ledger can be filtered by date range and printed or shared as a PDF to hand to the buyer or party.

### Daily summary and cash closing

- DAY-1: The daily summary shows, for a chosen date: total sales, cash sales, due payments received, new due given, total due outstanding, bags left per item, and money spent on stock.
- DAY-2: Cash closing shows the expected cash (opening cash + cash in − cash out). The user enters the counted cash; the app records the difference and an optional note.
- DAY-3: Once a day is closed, entries for that day can only be changed by the owner.

### Profit (owner only)

- PRO-1: Profit covers rice only; shop expenses are not tracked.
- PRO-2: Profit = selling price − buying cost − share of transport and labour + delivery charge − discounts, adjusted for returns and damaged bags.
- PRO-3 (proposed): Buying cost is taken from the oldest stock first (FIFO).
- PRO-4: Transport and labour on a purchase are spread across its bags equally.
- PRO-5: Profit can be viewed by day, month or custom range, and by item.

### Printing

- PRT-1: Receipts print on a small receipt printer by default (58 or 80 mm), with an A4 option.
- PRT-2: Receipts and ledgers print in Bangla with the shop name, date, items, totals, amount paid and remaining due.

### Change log and deleted entries

- LOG-1 (proposed): Every edit and delete is logged with user, time, and old and new values.
- LOG-2 (proposed): Deleted entries are hidden from normal screens but stay visible to the owner, who can restore them.
- LOG-3: Deleting an entry reverses its effect on stock and balances.

### Starting data

- INIT-1 (proposed): Before go-live, the owner enters opening stock per item, each buyer's due, and each party's balance from the paper book.
- INIT-2: Opening entries are marked as "opening balance" in ledgers and reports.

## UX and language

The app is built for a shop user who knows apps but is not technical: few fields, large buttons, plain Bangla.

- UX-1: The home screen has four large buttons: New sale, New purchase, Receive payment, Today's summary. Other screens (due list, ledgers, stock, profit, settings) sit in a simple menu.
- UX-2: All screens, messages, receipts and printed ledgers are in Bangla, using Bangla digits for amounts and dates.
- UX-3: Each screen asks only for what is needed; optional fields (delivery, transport, promised date) stay folded until tapped.
- UX-4: Buyer, party and item fields search as you type, with recent ones at the top.
- UX-5: Totals, paid and remaining due update live as the user types.
- UX-6: Every save and delete shows a confirmation with a short summary (for example, "১০ বস্তা, মোট ১২,৫০০ টাকা, বাকি ২,৫০০ টাকা — সেভ করবেন?").
- UX-7: Screens work on a phone in portrait from 360 px wide and on a computer browser.
- UX-8: Money shows in taka with thousands separators; dates use day, month name and year.
- UX-9: Error messages say what to fix in plain words, never technical codes.

## Data model

Stock and balances are never stored as editable numbers; they are worked out from movements, so every figure can be traced to an entry.

| Entity | Key fields | Notes |
| --- | --- | --- |
| User | name, phone or email, role (Owner, Staff), active | Own login: hashed password, server-side sessions |
| Setting | shop name, address, staff discount limit, default printer size | One row per shop |
| Item | brand, bag size (kg), selling price, active | Brand + size is unique |
| Location | name | "Shop" in v1; godowns later |
| Buyer | name, phone, address, opening due | Walk-in sales need no buyer |
| Party | name, phone, address, opening balance | Supplier of rice |
| Purchase | party, date, transport cost, labour cost, note | Has purchase lines |
| Purchase line | item, bags, buying price per bag | Creates a stock batch for FIFO |
| Sale | buyer, date, discount, delivery charge, promised date, note | Has sale lines |
| Sale line | item, bags, selling price per bag, cost taken (FIFO) | Cost hidden from staff |
| Payment | buyer or party, date, amount, method, reference, direction (in or out) | Linked to dues through allocations |
| Payment allocation | payment, sale or purchase, amount | Oldest-first when paid on total balance |
| Return | buyer or party, original sale or purchase, date, settlement (due, cash, advance) | Has return lines |
| Stock movement | item, location, bags (+ or −), type, source entry | Sale, purchase, return, adjustment, opening |
| Stock adjustment | item, bags, reason (damaged, count fix), date | Owner and staff |
| Cash closing | date, expected cash, counted cash, difference, note, closed by | One per day |
| Change log | table, record, action (edit, delete, restore), old value, new value, user, time | Owner only |

All entry tables carry created by, created at and a deleted flag, so deletes are soft and restorable.

## Non-functional requirements and hosting

The app is self-built with no Supabase or Firebase: a Node.js API (Express, Prisma ORM), a React web app, and a PostgreSQL database. Login, permissions, backups and hosting are all the project's own.

| Area | Requirement |
| --- | --- |
| Platform | Responsive web app in current Chrome on Android and on a desktop browser; no app store install |
| Speed | Screens load in under 2 seconds and a sale saves in under 1 second on a normal shop connection |
| Security | Every user signs in with the app's own login; the API checks role and rules on every request, not only on screen |
| Privacy | Buying cost and profit are never sent to a staff user's browser |
| Data safety | Automatic daily database backups kept off the server; no hard deletes of entries |
| Correctness | Money stored in whole paisa; totals and balances computed by the API, each save in one database transaction |
| Audit | Every edit and delete logged with who, when and old value |
| Language | Bangla interface and print, with a Bangla font that prints on receipt printers |
| Printing | Works with a common 58 or 80 mm Bluetooth or USB receipt printer through the browser print dialog |
| Scale | Up to 10 users, 100 items, 2,000 buyers and parties, 200 entries a day |

## Release plan

The app ships in four phases, and the paper book is retired only after two weeks in which the app and the book agree.

```mermaid
flowchart LR
    P1["<b>Phase 1: Foundation</b><br/>Logins and roles<br/>Items, buyers, parties<br/>Opening stock and dues"]
    P2["<b>Phase 2: Daily trade</b><br/>Purchases and sales<br/>Payments and dues<br/>Due list<br/>Receipt printing"]
    P3["<b>Phase 3: Records &amp; closing</b><br/>Returns<br/>Buyer, party ledgers<br/>Daily summary<br/>Cash closing<br/>Change log"]
    P4["<b>Phase 4: Profit and launch</b><br/>Profit report<br/>A4 printing<br/>Staff training<br/>Deploy to live server"]
    G{{"Go live<br/>Gate: app matches the paper book<br/>for 2 weeks of side-by-side use"}}
    P1 --> P2 --> P3 --> P4 --> G
```

During the parallel run, staff record every entry in both the app and the paper book; the owner compares stock, dues and cash each evening.

## Open questions and decisions to confirm

The owner needs to confirm the proposed items and answer the open questions before build starts.

**Proposed items to confirm**

- [ ] Home screen with four large buttons (UX-1)
- [ ] Block a sale when stock is short (ITEM-7)
- [ ] Payment methods recorded only, no online integration (PAY-1)
- [ ] Oldest stock first for buying cost (PRO-3)
- [ ] Log every edit and delete; deleted entries visible to the owner (LOG-1, LOG-2)
- [ ] Enter opening stock, dues and party balances before go-live (INIT-1)
- [ ] Hosting for the API and PostgreSQL (VPS or managed database) and the monthly budget

**Open questions**

- [ ] Staff discount limit: taka per bag, taka per sale, or percent?
- [ ] Should staff edits and deletes need owner approval, or only be logged?
- [ ] Can staff edit entries from earlier days, or only today's (DAY-3)?
- [ ] Should walk-in cash sales skip the buyer record (SAL-7)?
- [ ] Spread transport and labour equally per bag, or by bag weight (PRO-4)?
- [ ] Is a bounced cheque possible, and how should it reverse the payment?
- [ ] Should the receipt show the buyer's total previous due?
- [ ] Which receipt printer model does the shop have or plan to buy?
- [ ] How many staff accounts are needed at launch?
