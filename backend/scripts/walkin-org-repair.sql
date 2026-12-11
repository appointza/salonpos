-- Walk-in data repair: customers and qr check-ins where orgId does not match the outlet's org.
-- PREVIEW ONLY — review results before running the UPDATE blocks.

-- Customers created by walk-in (system) with org/location mismatch
SELECT c.id,
       c."orgId" AS customer_org,
       l."orgId" AS location_org,
       c."locationId",
       c.phone,
       c.name,
       c.createdon
FROM customers c
INNER JOIN locations l ON l.id = c."locationId"
WHERE lower(trim(c.createdby)) = 'system'
  AND c."orgId" <> l."orgId";

-- Qr check-ins with the same mismatch
SELECT q.id,
       q."orgId" AS checkin_org,
       l."orgId" AS location_org,
       q."locationId",
       q."customerId",
       q.status,
       q.createdon
FROM "qrCheckins" q
INNER JOIN locations l ON l.id = q."locationId"
WHERE lower(trim(q.createdby)) = 'system'
  AND q."orgId" <> l."orgId";

/*
-- Fix customers (run only after verifying preview rows)
UPDATE customers c
SET "orgId" = l."orgId",
    updatedon = CURRENT_DATE,
    updatedby = 'repair-script'
FROM locations l
WHERE l.id = c."locationId"
  AND lower(trim(c.createdby)) = 'system'
  AND c."orgId" <> l."orgId";

-- Fix qr check-ins
UPDATE "qrCheckins" q
SET "orgId" = l."orgId",
    updatedon = CURRENT_DATE,
    updatedby = 'repair-script'
FROM locations l
WHERE l.id = q."locationId"
  AND lower(trim(q.createdby)) = 'system'
  AND q."orgId" <> l."orgId";
*/