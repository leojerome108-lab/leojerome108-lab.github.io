"""Builds portfolio-data.json from the Claude portfolio's database documents.

Usage: python3 tools/sync_portfolio.py holdings.json prices.json closes.json insights.json
Each file holds one document's data (a JSON object). Use an empty file or {} when a
document doesn't exist yet. Writes portfolio-data.json and prints whether anything changed.
"""
import json
import sys
from datetime import datetime, timezone


def load(path):
    try:
        text = open(path, encoding="utf-8").read().strip()
    except FileNotFoundError:
        return None
    return json.loads(text) if text else None


holdings, prices, closes, insights = (load(p) for p in sys.argv[1:5])
if not holdings or not holdings.get("positions"):
    sys.exit("holdings are missing; not writing anything")

out_path = "portfolio-data.json"
old = load(out_path) or {}
new = {"holdings": holdings, "prices": prices, "closes": closes or {}, "insights": insights}

if all(old.get(k) == new[k] for k in new):
    print("unchanged")
    sys.exit(0)

new = {"syncedAt": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"), **new}
with open(out_path, "w", encoding="utf-8") as f:
    json.dump(new, f, ensure_ascii=False, indent=1)
    f.write("\n")
print("updated")
