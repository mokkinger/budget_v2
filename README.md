# budget_v2

Eine offene Familienbudget-App, bei der der Betreiber keine Finanzdaten lesen kann.

**Stand:** Fundament. Es gibt ein Gerüst, noch keine Funktion.

Das Projekt ist nicht kommerziell. Es soll zeigen, wie man mit KI-Agenten eine App sauber entwickelt, prüft und betreibt. Es gibt keinen zugesicherten Support.

## Roadmap

| Etappe | Inhalt |
| --- | --- |
| M1 | Machbarkeit: Passkey, Verschlüsselung, Export, KI aus dem Browser |
| 0.1 | Fundament: Gerüst, CI, Testumgebung, Freigabe, Releases |
| 0.2 | Designkette: Figma, Tokens, Storybook |
| 0.3 | Kern: Passkey, Haushalt, Synchronisation, Budget |
| 0.4 | Bankimport, Excel-Export, Backup |
| 0.5 | KI mit eigenem Schlüssel |
| 0.9 | Härtung und externe Sicht auf die Verschlüsselung |
| 1.0 | Erstes offizielles Release |

## Lizenz

Noch keine. Bis eine gesetzt ist, sind alle Rechte vorbehalten.

## Umgebungen

Test und Produktion: [docs/UMGEBUNGEN.md](docs/UMGEBUNGEN.md).

## Lokal starten

Braucht Node ab 22.19 und pnpm.

```bash
pnpm install
pnpm dev
```

Die Seite läuft auf http://localhost:5173, der Server auf Port 8787. Prüfen: `pnpm typecheck`, `pnpm test`, `pnpm build`, `pnpm e2e` (einmalig vorher `pnpm exec playwright install chromium`).
