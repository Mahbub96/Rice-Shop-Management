ALTER TYPE "EntryKind" ADD VALUE IF NOT EXISTS 'correction';
ALTER TYPE "Counterparty" ADD VALUE IF NOT EXISTS 'walk_in';
ALTER TYPE "ChangeAction" ADD VALUE IF NOT EXISTS 'create';

ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "transport_method" "PaymentMethod" NOT NULL DEFAULT 'cash';
ALTER TABLE "purchases" ADD COLUMN IF NOT EXISTS "labour_method" "PaymentMethod" NOT NULL DEFAULT 'cash';

CREATE TABLE IF NOT EXISTS "receipt_counters" (
  "year" INTEGER NOT NULL,
  "next_no" INTEGER NOT NULL,
  "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "receipt_counters_pkey" PRIMARY KEY ("year")
);

CREATE TABLE IF NOT EXISTS "idempotency_keys" (
  "id" UUID NOT NULL,
  "actor_id" UUID NOT NULL,
  "operation" TEXT NOT NULL,
  "key" TEXT NOT NULL,
  "request_hash" TEXT NOT NULL,
  "record_id" UUID,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "idempotency_keys_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "idempotency_keys_actor_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX IF NOT EXISTS "idempotency_keys_actor_operation_key" ON "idempotency_keys"("actor_id", "operation", "key");
CREATE INDEX IF NOT EXISTS "idempotency_keys_created_at_idx" ON "idempotency_keys"("created_at");

ALTER TABLE "payments" DROP CONSTRAINT IF EXISTS "payments_one_counterparty";
ALTER TABLE "payments" ADD CONSTRAINT "payments_one_counterparty" CHECK (
  ("counterparty" = 'buyer' AND "buyer_id" IS NOT NULL AND "party_id" IS NULL) OR
  ("counterparty" = 'party' AND "party_id" IS NOT NULL AND "buyer_id" IS NULL) OR
  ("counterparty" = 'walk_in' AND "buyer_id" IS NULL AND "party_id" IS NULL AND "direction" = 'in' AND "method" = 'cash')
);

ALTER TABLE "batches" DROP CONSTRAINT IF EXISTS "batches_source";
ALTER TABLE "batches" ADD CONSTRAINT "batches_source" CHECK (
  ("kind" = 'opening' AND "purchase_line_id" IS NULL) OR
  ("kind" = 'normal' AND "purchase_line_id" IS NOT NULL) OR
  ("kind" = 'correction' AND "purchase_line_id" IS NULL)
);

CREATE TABLE IF NOT EXISTS "cash_openings" (
  "id" UUID NOT NULL,
  "date" DATE NOT NULL,
  "amount" BIGINT NOT NULL,
  "note" TEXT,
  "created_by" UUID NOT NULL,
  "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "cash_openings_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "cash_openings_date_key" UNIQUE ("date"),
  CONSTRAINT "cash_openings_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
