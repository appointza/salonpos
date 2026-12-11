"""Apply walk-in reward mode + invoice discount columns (idempotent SQL)."""
import json
import re
import sys
from pathlib import Path

import psycopg2

root = Path(__file__).resolve().parents[2]
for name in ("appsettings.Development.json", "appsettings.json"):
    cfg_path = root / name
    if cfg_path.is_file():
        break
else:
    print("No appsettings.json found under", root)
    sys.exit(1)

cfg = json.loads(cfg_path.read_text(encoding="utf-8"))
cs = cfg["ApplicationSettings"]["postgresqlconnection"]
parts = dict(re.findall(r"([^=;]+)=([^;]*)", cs))

sql_file = Path(__file__).with_name("20251205_invoice_discounts_org_walkin.sql")
sql = sql_file.read_text(encoding="utf-8")

conn = psycopg2.connect(
    host=parts["Host"],
    port=parts.get("Port", "5432"),
    dbname=parts["Database"],
    user=parts["Username"],
    password=parts["Password"],
)
conn.autocommit = True
with conn.cursor() as cur:
    cur.execute(sql)
    cur.execute(
        """
        SELECT table_name, column_name
        FROM information_schema.columns
        WHERE table_schema = 'public'
          AND (
            (table_name = 'organizations' AND column_name = 'walkInRewardMode')
            OR (table_name = 'invoices' AND column_name IN (
              'membershipDiscount', 'couponDiscount', 'rewardDiscount', 'pointsValue'
            ))
          )
        ORDER BY table_name, column_name
        """
    )
    rows = cur.fetchall()
conn.close()

print("Applied:", sql_file.name)
for table, col in rows:
    print(f"  {table}.{col}")
if not any(t == "organizations" for t, _ in rows):
    sys.exit(1)