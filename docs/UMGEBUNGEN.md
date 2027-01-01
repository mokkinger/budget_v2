# Umgebungen

| Umgebung | Worker | Datenbank (D1) | Erreichbar |
| --- | --- | --- | --- |
| lokal | `wrangler dev` | nur auf dem Rechner | localhost |
| Test | `budget-v2-test` | `budget-v2-test` | workers.dev, öffentlich |
| Produktion | `budget-v2` | `budget-v2-prod` | workers.dev, öffentlich |

Secrets gehören je Worker einzeln gesetzt (`wrangler secret put <NAME> --env <test|production>`). Heute gibt es keine.

Die Testumgebung ist öffentlich. Dort werden nur erfundene Daten verwendet.

## Datenbanken

`budget-v2-test` und `budget-v2-prod` wurden am 1.1.2027 mit Jurisdiktion EU angelegt. Die IDs stehen in `apps/server/wrangler.jsonc` und sind keine Geheimnisse. Die Jurisdiktion lässt sich nachträglich nicht ändern. Eine Ersatzdatenbank wird mit `wrangler d1 create <name> --jurisdiction=eu` angelegt.

## Ausrollen

| Auslöser | Ziel | Freigabe |
| --- | --- | --- |
| Merge nach `main` | Test | keine |
| veröffentlichtes Release `v*` | Produktion | Mark, in GitHub Actions |

Vor jedem Ausrollen laufen alle Prüfungen, danach der Funktionstest (`scripts/smoke.sh`). Die Änderungsliste erzeugt GitHub beim Release ("Generate release notes"). Alles läuft auf Runnern von GitHub.

Zurückrollen: `wrangler rollback --env <test|production>` setzt nur den Worker zurück, nicht die Datenbank.

## Einrichtung (einmalig)

1. Produktions-Worker anlegen, auf dem Mac: `pnpm build`, dann `pnpm --filter @budget/server exec wrangler deploy --env production`.
2. Cloudflare: zwei API-Tokens, je einer mit der Rolle Editor nur für `budget-v2-test` beziehungsweise `budget-v2`. Kein Token für alle Worker.
3. GitHub, Settings, Environments:
   - `test`: Deployment branches and tags: nur `main`. Secret `CLOUDFLARE_API_TOKEN` (Test-Token).
   - `production`: Required reviewers: Mark. Deployment branches and tags: nur Tags `v*`. Secret `CLOUDFLARE_API_TOKEN` (Produktions-Token).

Die Tokens gehören nur in die Environment-Secrets, nie ins Repo oder in einen Chat.

Grenze bis ERL-175: Agenten, die mit Marks GitHub-Anmeldung arbeiten, könnten die Freigabe technisch selbst erteilen.

## Noch offen

Ein Skript für erfundene Testdaten folgt mit dem ersten Datenmodell. Vorher gibt es keine Tabellen.
