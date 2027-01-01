# Umgebungen

| Umgebung | Worker | Datenbank (D1) | Erreichbar |
| --- | --- | --- | --- |
| lokal | `wrangler dev` | nur auf dem Rechner | localhost |
| Test | `budget-v2-test` | `budget-v2-test` | workers.dev, öffentlich |
| Produktion | `budget-v2` | `budget-v2-prod` | noch nicht (ERL-152) |

Secrets gehören je Worker einzeln gesetzt (`wrangler secret put <NAME> --env <test|production>`). Heute gibt es keine.

Die Testumgebung ist öffentlich. Dort werden nur erfundene Daten verwendet.

## Einmalig: Datenbanken anlegen

Die Jurisdiktion EU lässt sich nur beim Anlegen wählen und danach nicht ändern.

```bash
pnpm --filter @budget/server exec wrangler login
pnpm --filter @budget/server exec wrangler d1 create budget-v2-test --jurisdiction=eu
pnpm --filter @budget/server exec wrangler d1 create budget-v2-prod --jurisdiction=eu
```

Die ausgegebenen IDs in `apps/server/wrangler.jsonc` eintragen. Sie sind keine Geheimnisse.

## Test ausrollen

Von Hand, bis ERL-152 das beim Merge übernimmt:

```bash
pnpm deploy:test
```

## Noch offen

Ein Skript für erfundene Testdaten folgt mit dem ersten Datenmodell. Vorher gibt es keine Tabellen.
