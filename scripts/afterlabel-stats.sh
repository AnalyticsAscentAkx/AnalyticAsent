#!/usr/bin/env bash
# Afterlabel signups and cookie-free counts, read from the D1 database "afterlabel".
#   bash scripts/afterlabel-stats.sh          totals by event and the latest signups
# Read-only. Needs the wrangler login for craakash@analytics-ascent.com.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."
q() { npx wrangler d1 execute afterlabel --remote --json --command "$1" 2>/dev/null | python3 -c "
import json, sys
for block in json.load(sys.stdin):
    rows = block.get('results', [])
    if not rows: print('  (none)'); continue
    cols = list(rows[0])
    print('  ' + ' | '.join(cols))
    for r in rows: print('  ' + ' | '.join(str(r[c]) for c in cols))
"; }
echo "COUNTS BY EVENT (all time; real runs are the go/no-go number, target 30)"
q "SELECT event, COUNT(*) AS n, MIN(day) AS first, MAX(day) AS last FROM counts GROUP BY event ORDER BY n DESC"
echo; echo "SIGNUPS BY PLAN"
q "SELECT plan, COUNT(*) AS n FROM waitlist GROUP BY plan ORDER BY n DESC"
echo; echo "LATEST 20 SIGNUPS"
q "SELECT received_at, email, store, parcels, carrier, plan FROM waitlist ORDER BY id DESC LIMIT 20"
