#!/usr/bin/env bash
# Aufruf: smoke.sh <url> <umgebung> <version>
set -euo pipefail
url=$1 environment=$2 version=$3

get() { curl -fsS --max-time 10 "$url$1"; }

for attempt in $(seq 1 12); do
  if get /api/env | grep -qF "\"version\":\"$version\""; then break; fi
  if [ "$attempt" = 12 ]; then echo "Neue Version ist nicht erreichbar."; exit 1; fi
  sleep 5
done

get /api/env | grep -qF "\"environment\":\"$environment\"" || { echo "Falsche Umgebung."; exit 1; }
get /api/health | grep -qF '"ok":true' || { echo "Server oder Datenbank antworten nicht."; exit 1; }
get / | grep -qF 'id="root"' || { echo "Startseite fehlt."; exit 1; }
echo "Funktionstest bestanden: $url"
