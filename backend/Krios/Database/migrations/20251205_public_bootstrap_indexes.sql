-- Speed up public salon bootstrap (org-scoped catalogue + busy slots).

CREATE INDEX IF NOT EXISTS idx_appointments_org_loc_date
  ON appointments ("orgId", "locationId", date);

CREATE INDEX IF NOT EXISTS idx_services_org_active
  ON services ("orgId", active);

CREATE INDEX IF NOT EXISTS idx_staff_org
  ON staff ("orgId");

CREATE INDEX IF NOT EXISTS idx_shifts_org_loc
  ON shifts ("orgId", "locationId", date);

CREATE INDEX IF NOT EXISTS idx_leaves_org_loc
  ON leaves ("orgId", "locationId");

CREATE INDEX IF NOT EXISTS idx_wheel_segments_org
  ON "wheelSegments" ("orgId", active);

CREATE INDEX IF NOT EXISTS idx_scratch_prizes_org
  ON "scratchPrizes" ("orgId", active);

CREATE INDEX IF NOT EXISTS idx_qr_offers_org_status
  ON "qrOffers" ("orgId", status);

CREATE INDEX IF NOT EXISTS idx_wheel_spins_org_customer_status
  ON "wheelSpins" ("orgId", "customerId", status);

CREATE INDEX IF NOT EXISTS idx_scratch_plays_org_customer_status
  ON "scratchPlays" ("orgId", "customerId", status);