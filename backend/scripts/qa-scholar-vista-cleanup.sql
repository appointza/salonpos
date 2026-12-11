-- Scholar-vista QA cleanup (DO NOT RUN ON PRODUCTION without approval)
-- Targets test rows noted in QA report on build scholar-vista-host-deaf.

-- DELETE FROM customers WHERE id IN (37, 38, 41, 42, 44);
-- DELETE FROM invoices WHERE id IN (19, 20, 21);
-- DELETE FROM vouchers WHERE code LIKE 'QAT%' OR "couponId" IN (SELECT id FROM coupons WHERE code LIKE 'QA%');
-- DELETE FROM services WHERE id IN ('S-1744', 25);
-- UPDATE vouchers v SET status = 'Cancelled'
--   FROM coupons c WHERE v."couponId" = c.id AND duplicate_pool_index_issue;