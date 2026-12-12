-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "Role" AS ENUM ('owner', 'staff');

-- CreateEnum
CREATE TYPE "PrintSize" AS ENUM ('receipt58', 'receipt80', 'a4');

-- CreateEnum
CREATE TYPE "EntryKind" AS ENUM ('normal', 'opening');

-- CreateEnum
CREATE TYPE "Counterparty" AS ENUM ('buyer', 'party');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('cash', 'bank', 'bkash', 'nagad', 'cheque');

-- CreateEnum
CREATE TYPE "PaymentDirection" AS ENUM ('in', 'out');

-- CreateEnum
CREATE TYPE "ReturnType" AS ENUM ('from_buyer', 'to_party');

-- CreateEnum
CREATE TYPE "ReturnSettlement" AS ENUM ('reduce_due', 'cash', 'advance');

-- CreateEnum
CREATE TYPE "StockMovementKind" AS ENUM ('purchase', 'sale', 'return_in', 'return_out', 'damaged', 'correction', 'opening');

-- CreateEnum
CREATE TYPE "ChangeAction" AS ENUM ('edit', 'delete', 'restore', 'reopen');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "email" TEXT,
    "password_hash" TEXT NOT NULL,
    "role" "Role" NOT NULL DEFAULT 'staff',
    "active" BOOLEAN NOT NULL DEFAULT true,
    "failed_logins" INTEGER NOT NULL DEFAULT 0,
    "locked_until" TIMESTAMPTZ(3),
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sessions" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "token_hash" TEXT NOT NULL,
    "csrf_token" TEXT NOT NULL,
    "user_agent" TEXT,
    "expires_at" TIMESTAMPTZ(3) NOT NULL,
    "last_seen_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "settings" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "shop_name" TEXT NOT NULL,
    "address" TEXT,
    "phone" TEXT,
    "staff_discount_limit" BIGINT NOT NULL DEFAULT 0,
    "default_print" "PrintSize" NOT NULL DEFAULT 'receipt80',
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "items" (
    "id" UUID NOT NULL,
    "brand" TEXT NOT NULL,
    "bag_kg" DECIMAL(6,2) NOT NULL,
    "sell_price" BIGINT NOT NULL,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "locations" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "is_default" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "locations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "buyers" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "buyers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parties" (
    "id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "phone" TEXT,
    "address" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "parties_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchases" (
    "id" UUID NOT NULL,
    "party_id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "kind" "EntryKind" NOT NULL DEFAULT 'normal',
    "opening_amount" BIGINT NOT NULL DEFAULT 0,
    "transport" BIGINT NOT NULL DEFAULT 0,
    "labour" BIGINT NOT NULL DEFAULT 0,
    "note" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "purchases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "purchase_lines" (
    "id" UUID NOT NULL,
    "purchase_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "bags" INTEGER NOT NULL,
    "unit_price" BIGINT NOT NULL,

    CONSTRAINT "purchase_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "batches" (
    "id" UUID NOT NULL,
    "purchase_line_id" UUID,
    "kind" "EntryKind" NOT NULL DEFAULT 'normal',
    "item_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "bags_in" INTEGER NOT NULL,
    "bags_left" INTEGER NOT NULL,
    "unit_cost" BIGINT NOT NULL,
    "received_at" TIMESTAMPTZ(3) NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sales" (
    "id" UUID NOT NULL,
    "receipt_no" TEXT,
    "buyer_id" UUID,
    "date" DATE NOT NULL,
    "kind" "EntryKind" NOT NULL DEFAULT 'normal',
    "opening_amount" BIGINT NOT NULL DEFAULT 0,
    "discount" BIGINT NOT NULL DEFAULT 0,
    "delivery" BOOLEAN NOT NULL DEFAULT false,
    "delivery_charge" BIGINT NOT NULL DEFAULT 0,
    "address" TEXT,
    "promised_date" DATE,
    "note" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "sales_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_lines" (
    "id" UUID NOT NULL,
    "sale_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "bags" INTEGER NOT NULL,
    "unit_price" BIGINT NOT NULL,

    CONSTRAINT "sale_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "sale_line_batches" (
    "id" UUID NOT NULL,
    "sale_line_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "bags" INTEGER NOT NULL,
    "unit_cost" BIGINT NOT NULL,

    CONSTRAINT "sale_line_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payments" (
    "id" UUID NOT NULL,
    "counterparty" "Counterparty" NOT NULL,
    "buyer_id" UUID,
    "party_id" UUID,
    "date" DATE NOT NULL,
    "kind" "EntryKind" NOT NULL DEFAULT 'normal',
    "amount" BIGINT NOT NULL,
    "method" "PaymentMethod" NOT NULL,
    "reference" TEXT,
    "direction" "PaymentDirection" NOT NULL,
    "note" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "payments_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "id" UUID NOT NULL,
    "payment_id" UUID,
    "return_id" UUID,
    "sale_id" UUID,
    "purchase_id" UUID,
    "amount" BIGINT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "returns" (
    "id" UUID NOT NULL,
    "type" "ReturnType" NOT NULL,
    "buyer_id" UUID,
    "party_id" UUID,
    "sale_id" UUID,
    "purchase_id" UUID,
    "date" DATE NOT NULL,
    "settlement" "ReturnSettlement" NOT NULL,
    "note" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "returns_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_lines" (
    "id" UUID NOT NULL,
    "return_id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "bags" INTEGER NOT NULL,
    "unit_value" BIGINT NOT NULL,

    CONSTRAINT "return_lines_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "return_line_batches" (
    "id" UUID NOT NULL,
    "return_line_id" UUID NOT NULL,
    "batch_id" UUID NOT NULL,
    "bags" INTEGER NOT NULL,
    "unit_cost" BIGINT NOT NULL,

    CONSTRAINT "return_line_batches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "stock_movements" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "location_id" UUID NOT NULL,
    "batch_id" UUID,
    "bags" INTEGER NOT NULL,
    "unit_cost" BIGINT,
    "kind" "StockMovementKind" NOT NULL,
    "source_id" UUID,
    "date" DATE NOT NULL,
    "note" TEXT,
    "created_by" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,
    "deleted_at" TIMESTAMPTZ(3),

    CONSTRAINT "stock_movements_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "cash_closings" (
    "id" UUID NOT NULL,
    "date" DATE NOT NULL,
    "opening" BIGINT NOT NULL,
    "expected" BIGINT NOT NULL,
    "counted" BIGINT NOT NULL,
    "difference" BIGINT NOT NULL,
    "note" TEXT,
    "closed_by" UUID NOT NULL,
    "reopened" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "cash_closings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "change_log" (
    "id" UUID NOT NULL,
    "table_name" TEXT NOT NULL,
    "record_id" UUID NOT NULL,
    "action" "ChangeAction" NOT NULL,
    "old" JSONB,
    "new" JSONB,
    "user_id" UUID NOT NULL,
    "at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "change_log_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_phone_key" ON "users"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "users_email_key" ON "users"("email");

-- CreateIndex
CREATE UNIQUE INDEX "sessions_token_hash_key" ON "sessions"("token_hash");

-- CreateIndex
CREATE INDEX "sessions_user_id_idx" ON "sessions"("user_id");

-- CreateIndex
CREATE INDEX "sessions_expires_at_idx" ON "sessions"("expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "items_brand_bag_kg_key" ON "items"("brand", "bag_kg");

-- CreateIndex
CREATE UNIQUE INDEX "locations_name_key" ON "locations"("name");

-- CreateIndex
CREATE UNIQUE INDEX "buyers_phone_key" ON "buyers"("phone");

-- CreateIndex
CREATE INDEX "buyers_name_idx" ON "buyers"("name");

-- CreateIndex
CREATE UNIQUE INDEX "parties_phone_key" ON "parties"("phone");

-- CreateIndex
CREATE INDEX "parties_name_idx" ON "parties"("name");

-- CreateIndex
CREATE INDEX "purchases_party_id_date_idx" ON "purchases"("party_id", "date");

-- CreateIndex
CREATE INDEX "purchases_date_idx" ON "purchases"("date");

-- CreateIndex
CREATE INDEX "purchase_lines_purchase_id_idx" ON "purchase_lines"("purchase_id");

-- CreateIndex
CREATE UNIQUE INDEX "batches_purchase_line_id_key" ON "batches"("purchase_line_id");

-- CreateIndex
CREATE INDEX "batches_item_id_received_at_idx" ON "batches"("item_id", "received_at");

-- CreateIndex
CREATE UNIQUE INDEX "sales_receipt_no_key" ON "sales"("receipt_no");

-- CreateIndex
CREATE INDEX "sales_buyer_id_date_idx" ON "sales"("buyer_id", "date");

-- CreateIndex
CREATE INDEX "sales_date_idx" ON "sales"("date");

-- CreateIndex
CREATE INDEX "sale_lines_sale_id_idx" ON "sale_lines"("sale_id");

-- CreateIndex
CREATE INDEX "sale_lines_item_id_idx" ON "sale_lines"("item_id");

-- CreateIndex
CREATE INDEX "sale_line_batches_sale_line_id_idx" ON "sale_line_batches"("sale_line_id");

-- CreateIndex
CREATE INDEX "sale_line_batches_batch_id_idx" ON "sale_line_batches"("batch_id");

-- CreateIndex
CREATE INDEX "payments_buyer_id_date_idx" ON "payments"("buyer_id", "date");

-- CreateIndex
CREATE INDEX "payments_party_id_date_idx" ON "payments"("party_id", "date");

-- CreateIndex
CREATE INDEX "payments_date_idx" ON "payments"("date");

-- CreateIndex
CREATE INDEX "payment_allocations_payment_id_idx" ON "payment_allocations"("payment_id");

-- CreateIndex
CREATE INDEX "payment_allocations_return_id_idx" ON "payment_allocations"("return_id");

-- CreateIndex
CREATE INDEX "payment_allocations_sale_id_idx" ON "payment_allocations"("sale_id");

-- CreateIndex
CREATE INDEX "payment_allocations_purchase_id_idx" ON "payment_allocations"("purchase_id");

-- CreateIndex
CREATE INDEX "returns_buyer_id_date_idx" ON "returns"("buyer_id", "date");

-- CreateIndex
CREATE INDEX "returns_party_id_date_idx" ON "returns"("party_id", "date");

-- CreateIndex
CREATE INDEX "return_lines_return_id_idx" ON "return_lines"("return_id");

-- CreateIndex
CREATE INDEX "return_line_batches_return_line_id_idx" ON "return_line_batches"("return_line_id");

-- CreateIndex
CREATE INDEX "return_line_batches_batch_id_idx" ON "return_line_batches"("batch_id");

-- CreateIndex
CREATE INDEX "stock_movements_item_id_location_id_idx" ON "stock_movements"("item_id", "location_id");

-- CreateIndex
CREATE INDEX "stock_movements_source_id_idx" ON "stock_movements"("source_id");

-- CreateIndex
CREATE INDEX "stock_movements_date_idx" ON "stock_movements"("date");

-- CreateIndex
CREATE UNIQUE INDEX "cash_closings_date_key" ON "cash_closings"("date");

-- CreateIndex
CREATE INDEX "change_log_table_name_record_id_idx" ON "change_log"("table_name", "record_id");

-- CreateIndex
CREATE INDEX "change_log_at_idx" ON "change_log"("at");

-- CreateIndex
CREATE INDEX "change_log_user_id_idx" ON "change_log"("user_id");

-- AddForeignKey
ALTER TABLE "sessions" ADD CONSTRAINT "sessions_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "items" ADD CONSTRAINT "items_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "buyers" ADD CONSTRAINT "buyers_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parties" ADD CONSTRAINT "parties_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "parties"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_purchase_line_id_fkey" FOREIGN KEY ("purchase_line_id") REFERENCES "purchase_lines"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "batches" ADD CONSTRAINT "batches_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "buyers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sales" ADD CONSTRAINT "sales_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_line_batches" ADD CONSTRAINT "sale_line_batches_sale_line_id_fkey" FOREIGN KEY ("sale_line_id") REFERENCES "sale_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "sale_line_batches" ADD CONSTRAINT "sale_line_batches_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "buyers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "parties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_return_id_fkey" FOREIGN KEY ("return_id") REFERENCES "returns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "returns" ADD CONSTRAINT "returns_buyer_id_fkey" FOREIGN KEY ("buyer_id") REFERENCES "buyers"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "returns" ADD CONSTRAINT "returns_party_id_fkey" FOREIGN KEY ("party_id") REFERENCES "parties"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "returns" ADD CONSTRAINT "returns_sale_id_fkey" FOREIGN KEY ("sale_id") REFERENCES "sales"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "returns" ADD CONSTRAINT "returns_purchase_id_fkey" FOREIGN KEY ("purchase_id") REFERENCES "purchases"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "returns" ADD CONSTRAINT "returns_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_lines" ADD CONSTRAINT "return_lines_return_id_fkey" FOREIGN KEY ("return_id") REFERENCES "returns"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_lines" ADD CONSTRAINT "return_lines_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_line_batches" ADD CONSTRAINT "return_line_batches_return_line_id_fkey" FOREIGN KEY ("return_line_id") REFERENCES "return_lines"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "return_line_batches" ADD CONSTRAINT "return_line_batches_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_location_id_fkey" FOREIGN KEY ("location_id") REFERENCES "locations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_batch_id_fkey" FOREIGN KEY ("batch_id") REFERENCES "batches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "cash_closings" ADD CONSTRAINT "cash_closings_closed_by_fkey" FOREIGN KEY ("closed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "change_log" ADD CONSTRAINT "change_log_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- ---------------------------------------------------------------------------
-- Hand-written rules Prisma cannot express (SRS "Data requirements").
-- ---------------------------------------------------------------------------

-- Users must have at least one login identifier
ALTER TABLE "users" ADD CONSTRAINT "users_login_present" CHECK ("phone" IS NOT NULL OR "email" IS NOT NULL);

-- Settings is a single row
ALTER TABLE "settings" ADD CONSTRAINT "settings_single_row" CHECK ("id" = 1);
ALTER TABLE "settings" ADD CONSTRAINT "settings_discount_limit_nonneg" CHECK ("staff_discount_limit" >= 0);

-- Items
ALTER TABLE "items" ADD CONSTRAINT "items_bag_kg_positive" CHECK ("bag_kg" > 0);
ALTER TABLE "items" ADD CONSTRAINT "items_sell_price_nonneg" CHECK ("sell_price" >= 0);

-- Purchases
ALTER TABLE "purchases" ADD CONSTRAINT "purchases_costs_nonneg" CHECK ("transport" >= 0 AND "labour" >= 0 AND "opening_amount" >= 0);
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_bags_min" CHECK ("bags" >= 1);
ALTER TABLE "purchase_lines" ADD CONSTRAINT "purchase_lines_price_positive" CHECK ("unit_price" > 0);

-- Batches
ALTER TABLE "batches" ADD CONSTRAINT "batches_bags_valid" CHECK ("bags_in" >= 1 AND "bags_left" >= 0 AND "bags_left" <= "bags_in");
ALTER TABLE "batches" ADD CONSTRAINT "batches_unit_cost_nonneg" CHECK ("unit_cost" >= 0);
ALTER TABLE "batches" ADD CONSTRAINT "batches_source" CHECK (("kind" = 'opening' AND "purchase_line_id" IS NULL) OR ("kind" = 'normal' AND "purchase_line_id" IS NOT NULL));

-- Sales
ALTER TABLE "sales" ADD CONSTRAINT "sales_amounts_nonneg" CHECK ("discount" >= 0 AND "delivery_charge" >= 0 AND "opening_amount" >= 0);
ALTER TABLE "sales" ADD CONSTRAINT "sales_receipt_for_normal" CHECK (("kind" = 'normal' AND "receipt_no" IS NOT NULL) OR ("kind" = 'opening' AND "receipt_no" IS NULL AND "buyer_id" IS NOT NULL));
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_bags_min" CHECK ("bags" >= 1);
ALTER TABLE "sale_lines" ADD CONSTRAINT "sale_lines_price_nonneg" CHECK ("unit_price" >= 0);
ALTER TABLE "sale_line_batches" ADD CONSTRAINT "sale_line_batches_bags_min" CHECK ("bags" >= 1);

-- Payments: exactly one counterparty, matching the counterparty column
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_one_counterparty" CHECK (
  ("counterparty" = 'buyer' AND "buyer_id" IS NOT NULL AND "party_id" IS NULL) OR
  ("counterparty" = 'party' AND "party_id" IS NOT NULL AND "buyer_id" IS NULL)
);

-- Allocations: one source (payment or return), one target (sale or purchase)
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_one_source" CHECK (num_nonnulls("payment_id", "return_id") = 1);
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_one_target" CHECK (num_nonnulls("sale_id", "purchase_id") = 1);

-- Returns
ALTER TABLE "returns" ADD CONSTRAINT "returns_one_counterparty" CHECK (
  ("type" = 'from_buyer' AND "buyer_id" IS NOT NULL AND "party_id" IS NULL AND "purchase_id" IS NULL) OR
  ("type" = 'to_party' AND "party_id" IS NOT NULL AND "buyer_id" IS NULL AND "sale_id" IS NULL)
);
ALTER TABLE "return_lines" ADD CONSTRAINT "return_lines_bags_min" CHECK ("bags" >= 1);
ALTER TABLE "return_lines" ADD CONSTRAINT "return_lines_value_nonneg" CHECK ("unit_value" >= 0);
ALTER TABLE "return_line_batches" ADD CONSTRAINT "return_line_batches_bags_min" CHECK ("bags" >= 1);

-- Stock movements
ALTER TABLE "stock_movements" ADD CONSTRAINT "stock_movements_bags_nonzero" CHECK ("bags" <> 0);

-- FIFO lookup: open batches per item in receive order (Architecture §7.3)
CREATE INDEX "batches_open_fifo_idx" ON "batches" ("item_id", "received_at", "id") WHERE "bags_left" > 0 AND "deleted_at" IS NULL;

-- Change log is insert-only (FR-LOG-1, NFR-6 in Architecture): block UPDATE and DELETE
CREATE FUNCTION "change_log_insert_only"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'change_log is insert-only';
END;
$$;
CREATE TRIGGER "change_log_no_update_delete"
  BEFORE UPDATE OR DELETE ON "change_log"
  FOR EACH ROW EXECUTE FUNCTION "change_log_insert_only"();
