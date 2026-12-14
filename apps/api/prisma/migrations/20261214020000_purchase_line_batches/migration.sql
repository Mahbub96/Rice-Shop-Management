DROP INDEX IF EXISTS "batches_purchase_line_id_key";
CREATE INDEX IF NOT EXISTS "batches_purchase_line_id_idx" ON "batches"("purchase_line_id");
