"""Apply wave-3 migrations: bootstrap indexes, referral dedup, invoice clientRequestId."""
import json
import re
import sys
from pathlib import Path

import psycopg2

here = Path(__file__).resolve().parent
root = here.parents[1]
cfg_path = root / "appsettings.json"
if not cfg_path.is_file():
    print("Missing", cfg_path)
    sys.exit(1)

cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
cs = cfg["ApplicationSettings"]["postgresqlconnection"]
parts = dict(re.findall(r"([^=;]+)=([^;]*)", cs))

files = [
    "20251205_public_bootstrap_indexes.sql",
    "20251205_referral_wheel_unique.sql",
    "20251205_invoice_client_request_id.sql",
]

conn = psycopg2.connect(
    host=parts["Host"],
    port=parts.get("Port", "5432"),
    dbname=parts["Database"],
    user=parts["Username"],
    password=parts["Password"],
)
conn.autocommit = True
cur = conn.cursor()
for name in files:
    sql = (here / name).read_text(encoding="utf-8")
    print("Applying", name, "...")
    try:
        cur.execute(sql)
        print("  OK")
    except Exception as e:
        print("  FAILED:", e)
        conn.close()
        sys.exit(1)

cur.execute(
    """
    SELECT indexname FROM pg_indexes WHERE schemaname='public' AND indexname IN (
      'idx_wheel_spins_org_customer_status',
      'ux_wheel_spins_referral_ref',
      'ux_invoices_org_client_request'
    ) ORDER BY indexname
    """
)
idx = [r[0] for r in cur.fetchall()]
cur.execute(
    """
    SELECT column_name FROM information_schema.columns
    WHERE table_schema='public' AND table_name='invoices' AND column_name='clientRequestId'
    """
)
col = cur.fetchone()
conn.close()

print("Indexes present:", idx)
print("invoices.clientRequestId:", col[0] if col else "MISSING")
if len(idx) < 3 or not col:
    sys.exit(1)
print("All wave-3 migrations applied.")