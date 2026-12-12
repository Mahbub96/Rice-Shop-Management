# Amin Traders: App Requirements

11 December 2026

## 1. Goal

Replace the shop's pen-and-paper records with a very simple web app for rice buying, selling, stock and dues.

- Works on phone and computer (internet at the shop is reliable).
- App and receipts are in Bangla.
- The main user knows how to use software but is not tech-savvy.

## 2. Ease of use (proposed)

- Home screen with four large buttons: New sale, New purchase, Receive payment, Today's summary.
- Plain Bangla words and few fields per screen.
- Confirmation before saving or deleting.

## 3. Users and permissions

Each person has their own login. Access depends on role (Owner or Staff).

| Action | Owner | Staff |
| --- | --- | --- |
| Sell on due | Yes | Yes |
| Give discount | Yes | Up to owner's limit |
| Edit or delete entries | Yes | Yes |
| Change selling price | Yes | No |
| View profit | Yes | No |

## 4. Rice and stock

- Each item is a brand plus a bag size. Any size can be added.
- Only full bags are sold.
- One storage place now, with the option to add godowns.
- Damaged bags are recorded as a stock adjustment.

## 5. Purchases from parties

- Record party, item, bags, buying price and date.
- Pay in full, in part, on due or in advance.
- Transport and labour cost is optional per purchase.
- Track what the shop owes each party.

## 6. Sales to buyers

- Record buyer, item, bags, price and discount.
- Price can differ by buyer or quantity.
- Delivery and delivery charge are optional per sale.
- Pay in full, in part, on due or from an advance.
- Promised payment date is optional.
- Print a receipt.
- Block a sale if stock is short (proposed).

## 7. Payments and dues

- Methods: cash, bank, bKash, Nagad, cheque (recorded only, no online integration; proposed).
- A buyer can have several open dues, with no maximum.
- Pay against a specific sale or the total balance.
- A payment on the total balance clears the oldest due first.
- A due list shows who owes, how much and since when.

## 8. History

- Each buyer has a history of purchases, payments, returns and balance.
- The history can be printed and handed to the buyer.
- Each party has the same kind of ledger.

## 9. Returns

- Buyers can return bags, and the shop can return bags to parties.
- A return updates stock and can be deducted from the due.

## 10. Daily summary and closing

- Total sales and cash sales.
- Due payments received.
- New due and total due.
- Bags left of each rice.
- Money spent on stock.
- Daily cash closing: compare counted cash with the app and record any difference.

## 11. Profit (owner only)

- Rice profit only. Shop expenses such as rent and salary are not tracked.
- Counts selling price, buying cost, transport, labour, delivery charge, discounts, returns and damaged bags.
- Buying cost is taken from the oldest stock first (proposed).

## 12. Printing

- Small receipt printer by default, with an A4 option.

## 13. Safety and records

- Every edit and delete is logged with who, when and the old value (proposed).
- Deleted entries stay visible to the owner (proposed).

## 14. Starting data (proposed)

- Enter current stock, buyer dues and party balances from the paper book before first use.

## 15. Hosting (proposed)

- Supabase for database and logins.
- Free plan for building and testing; paid Pro plan (from $25 a month) for live use, with daily backups.

## Not in the first version

- SMS due reminders
- Shop expenses
- Other features may be added later
