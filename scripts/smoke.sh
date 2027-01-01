#!/usr/bin/env bash
# Aufruf: smoke.sh <url> <umgebung> <version>
set -euo pipefail
url=$1 environment=$2 version=$3

get() { curl -fsS --max-time 10 "$url$1"; }
has() { [[ "$1" == *"$2"* ]]; }

env_json=""
for attempt in $(seq 1 12); do
  env_json=$(get /api/env) || env_json=""
  if has "$env_json" "\"version\":\"$version\""; then break; fi
  if [ "$attempt" = 12 ]; then echo "Erwartete Version läuft nicht auf $url."; exit 1; fi
  sleep 5
done

has "$env_json" "\"environment\":\"$environment\"" || { echo "Falsche Umgebung."; exit 1; }
health=$(get /api/health)
has "$health" '"ok":true' || { echo "Server oder Datenbank antworten nicht."; exit 1; }
page=$(get /)
has "$page" 'id="root"' || { echo "Startseite fehlt."; exit 1; }
headers=$(curl -fsSI --max-time 10 "$url/")
has "${headers,,}" "content-security-policy:" || { echo "Security-Header fehlen auf der Startseite."; exit 1; }
echo "Funktionstest bestanden: $url"
