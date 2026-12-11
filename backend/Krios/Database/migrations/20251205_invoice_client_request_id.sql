ALTER TABLE invoices
  ADD COLUMN IF NOT EXISTS "clientRequestId" text;

CREATE UNIQUE INDEX IF NOT EXISTS ux_invoices_org_client_request
  ON invoices ("orgId", "clientRequestId")
  WHERE "clientRequestId" IS NOT NULL AND TRIM("clientRequestId") <> '';