-- Deactivate blank QR offers and membership plans (ids often 2 in QA).
-- Table names match create_tables.sql (camelCase, quoted).
UPDATE "qrOffers" SET status = 'Paused'
WHERE id = 2
   OR trim(coalesce(title, '')) = ''
   OR (
     trim(coalesce("offerType", '')) = ''
     AND coalesce("buyQty", 0) = 0
     AND trim(coalesce(description, '')) = ''
   );

UPDATE "membershipPlans" SET status = 'Inactive'
WHERE trim(coalesce(name, '')) = '' OR coalesce(price, 0) = 0;

UPDATE "scratchPlays" SET status = 'Pending'
WHERE status IN ('Active', '') AND lower(coalesce("rewardType", '')) NOT IN ('bonus points', 'no prize');

UPDATE "wheelSpins" SET status = 'Pending'
WHERE status IN ('Active', '') AND lower(coalesce("rewardType", '')) NOT IN ('bonus points', 'no prize');

UPDATE "scratchPrizes" SET active = 'No'
WHERE "orgId" NOT IN (SELECT DISTINCT "orgId" FROM organizations WHERE status = 'Active')
   OR id = 23;

UPDATE "wheelSegments" SET active = 'No'
WHERE "orgId" NOT IN (SELECT DISTINCT "orgId" FROM organizations WHERE status = 'Active')
   OR id = 30;

UPDATE services SET active = 'Yes'
WHERE trim(lower(coalesce(active, ''))) IN ('', 'yes', 'active');

UPDATE services SET active = 'No'
WHERE trim(lower(coalesce(active, ''))) IN ('no', 'inactive');