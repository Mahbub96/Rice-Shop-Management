ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "source_id" UUID;
ALTER TABLE "payments" ADD COLUMN IF NOT EXISTS "source_type" TEXT;
ALTER TABLE "payment_allocations" ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ(3);
ALTER TABLE "stock_movements" ADD COLUMN IF NOT EXISTS "adjustment_id" UUID;
CREATE INDEX IF NOT EXISTS "payments_source_idx" ON "payments"("source_id", "source_type");
CREATE INDEX IF NOT EXISTS "stock_movements_adjustment_id_idx" ON "stock_movements"("adjustment_id");
ALTER TABLE "cash_closings" ADD COLUMN IF NOT EXISTS "review_required" BOOLEAN NOT NULL DEFAULT FALSE;
DROP INDEX IF EXISTS "batches_purchase_line_id_key";
