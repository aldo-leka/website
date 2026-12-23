#!/usr/bin/env bash
# Daily: the apps' public download numbers (App Store collector cache + Google Play bulk reports + Chrome Web Store +
# active devices) to the website VPS. Runs on ringbrio-prod-01 (armrest-stats.timer; the name is historical).
# For each app it runs app-downloads.py on lekasoft-ops-01 over ssh, reading the Sales reports that host already
# caches (its own Sales-only App Store Connect key never moves), adds the other stores with app-stats-extra.py, and
# writes the result atomically to the folders docker-compose.yml mounts read-only into the website.
# One app's trouble never stops the others; the script fails at the end if any app failed.
set -uo pipefail
here="$(cd "$(dirname "$0")" && pwd)"
reader="${ARMREST_READER:-root@100.65.219.26}"   # lekasoft-ops-01: read-only, nothing is written there
site="${ARMREST_SITE:-root@100.71.195.55}"       # ubuntu-8gb-hel1-1, the website VPS

# slug | name | Apple id | Google Play package (- = none) | Chrome Web Store item (- = none) | file on the VPS
apps=(
  "armrest|Armrest|6827177752|com.aldoleka.armrest|-|/root/website/data/armrest/downloads.json"
  "edgar-reader|Edgar Reader|6843453347|com.aldoleka.edgarreader|obbkeiaeaboofjobngdeahebgiacpfgo|/root/website/data/apps/edgar-reader.json"
  "count-my-shift|Count My Shift|6814605499|-|-|/root/website/data/apps/count-my-shift.json"
  "steady-rounds|Steady Rounds|6814609737|-|-|/root/website/data/apps/steady-rounds.json"
  "jobalbum|JobAlbum|6814814479|-|-|/root/website/data/apps/jobalbum.json"
  "quill|Quill|6848796186|com.aldoleka.quill|-|/root/website/data/apps/quill.json"
)
check='import json, sys; d = json.loads(sys.argv[1]); assert d["version"] == 1 and d["stores"]["appStore"]["total"] >= 0'
summary='import json, sys
d = json.loads(sys.argv[1]); s = d["stores"]; g = s.get("googlePlay"); c = s.get("chromeWebStore") or {}
print(s["appStore"]["total"], "App Store through", s["appStore"]["dataThrough"], "|", g["total"] if g else "no", "Google Play",
      "| chrome users", (c.get("users") or {}).get("count", "-"), "| active", d.get("activeDevices", {}))'
failed=0

one() {
  local slug="$1" name="$2" apple="$3" package="$4" chrome="$5" file="$6" json extra
  json="$(ssh -o BatchMode=yes -o ConnectTimeout=20 "$reader" python3 - --app-id "$apple" --name "$(printf '%q' "$name")" \
    < "$here/app-downloads.py")" || return 1
  # Never replace a good file with a broken one.
  python3 -I -c "$check" "$json" || return 1
  # The other stores and active devices, read here with keys kept in ~/private/armrest-stats (never in git, the image
  # or the website VPS). If that part fails, the App Store numbers still go out.
  [ "$package" = - ] && package=""
  [ "$chrome" = - ] && chrome=""
  if extra="$(printf '%s\n' "$json" | python3 "$here/app-stats-extra.py" --cache-name "$([ "$slug" = armrest ] && echo extra || echo "$slug")" \
      --apple-id "$apple" --package "$package" --chrome-item "$chrome")" && python3 -I -c "$check" "$extra"; then
    json="$extra"
  else
    echo "$slug: other stores / active devices step failed; App Store numbers only" >&2
  fi
  local dir="${file%/*}" base="${file##*/}"
  printf '%s\n' "$json" | ssh -o BatchMode=yes -o ConnectTimeout=20 "$site" \
    "mkdir -p $dir && cat > $dir/.$base.tmp && chmod 644 $dir/.$base.tmp && mv $dir/.$base.tmp $file" || return 1
  echo "$slug: $(python3 -I -c "$summary" "$json")"
}

for row in "${apps[@]}"; do
  IFS='|' read -r slug name apple package chrome file <<< "$row"
  if ! one "$slug" "$name" "$apple" "$package" "$chrome" "$file"; then
    echo "$slug: FAILED, its last file stays as it was" >&2
    failed=1
  fi
done
exit "$failed"
