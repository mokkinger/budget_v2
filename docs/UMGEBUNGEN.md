# Umgebungen

| Umgebung | Worker | Datenbank (D1) | Erreichbar |
| --- | --- | --- | --- |
| lokal | `wrangler dev` | nur auf dem Rechner | localhost |
| Test | `budget-v2-test` | `budget-v2-test` | workers.dev, öffentlich |
| Produktion | `budget-v2` | `budget-v2-prod` | noch nicht (ERL-152) |

Secrets gehören je Worker einzeln gesetzt (`wrangler secret put <NAME> --env <test|production>`). Heute gibt es keine.

Die Testumgebung ist öffentlich. Dort werden nur erfundene Daten verwendet.

## Datenbanken

`budget-v2-test` und `budget-v2-prod` wurden am 1.1.2027 mit Jurisdiktion EU angelegt. Die IDs stehen in `apps/server/wrangler.jsonc` und sind keine Geheimnisse. Die Jurisdiktion lässt sich nachträglich nicht ändern. Eine Ersatzdatenbank wird mit `wrangler d1 create <name> --jurisdiction=eu` angelegt.

## Test ausrollen

Von Hand, bis ERL-152 das beim Merge übernimmt. Beim ersten Mal vorher anmelden mit `pnpm --filter @budget/server exec wrangler login`.

```bash
pnpm deploy:test
```

## Noch offen

Ein Skript für erfundene Testdaten folgt mit dem ersten Datenmodell. Vorher gibt es keine Tabellen.
