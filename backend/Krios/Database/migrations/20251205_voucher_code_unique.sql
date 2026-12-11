-- Remove duplicate voucher codes per org (keep lowest id).
DELETE FROM vouchers v
USING vouchers v2
WHERE v.""orgId"" = v2.""orgId""
  AND lower(trim(v.code)) = lower(trim(v2.code))
  AND v.id > v2.id
  AND trim(coalesce(v.code, '')) <> '';

CREATE UNIQUE INDEX IF NOT EXISTS vouchers_org_code_unique
  ON vouchers (""orgId"", lower(trim(code)))
  WHERE trim(coalesce(code, '')) <> '';