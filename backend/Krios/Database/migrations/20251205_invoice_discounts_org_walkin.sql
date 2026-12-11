ALTER TABLE invoices ADD COLUMN IF NOT EXISTS "membershipDiscount" numeric DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS "couponDiscount" numeric DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS "rewardDiscount" numeric DEFAULT 0;
ALTER TABLE invoices ADD COLUMN IF NOT EXISTS "pointsValue" numeric DEFAULT 0;

ALTER TABLE organizations ADD COLUMN IF NOT EXISTS "walkInRewardMode" text DEFAULT '';