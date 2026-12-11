-- One referral reward spin per referrer + referred guest (org scope).

CREATE UNIQUE INDEX IF NOT EXISTS ux_wheel_spins_referral_ref
  ON "wheelSpins" ("orgId", "customerId", source, "referenceId")
  WHERE LOWER(TRIM(source)) = 'referral';