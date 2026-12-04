#!/usr/bin/env bash
# Daily: Armrest's public download numbers from the App Store collector's cache to the website VPS.
# Runs on ringbrio-prod-01 (armrest-stats.timer). It runs armrest-downloads.py on lekasoft-ops-01 over ssh,
# reading the Sales reports that host already caches (its own Sales-only App Store Connect key never moves),
# and writes the result atomically to the folder docker-compose.yml mounts read-only into the website.
set -euo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
reader="${ARMREST_READER:-root@100.65.219.26}"   # lekasoft-ops-01: read-only, nothing is written there
site="${ARMREST_SITE:-root@100.71.195.55}"       # ubuntu-8gb-hel1-1, the website VPS
dir=/root/website/data/armrest
json="$(ssh -o BatchMode=yes -o ConnectTimeout=20 "$reader" python3 - < "$here/armrest-downloads.py")"
# Never replace a good file with a broken one.
python3 -I -c 'import json, sys; d = json.loads(sys.argv[1]); assert d["version"] == 1 and d["stores"]["appStore"]["total"] >= 0' "$json"
printf '%s\n' "$json" | ssh -o BatchMode=yes -o ConnectTimeout=20 "$site" \
  "mkdir -p $dir && cat > $dir/.downloads.json.tmp && chmod 644 $dir/.downloads.json.tmp && mv $dir/.downloads.json.tmp $dir/downloads.json"
echo "armrest stats: $(python3 -I -c 'import json, sys; s = json.loads(sys.argv[1])["stores"]["appStore"]; print(s["total"], "downloads through", s["dataThrough"])' "$json")"
