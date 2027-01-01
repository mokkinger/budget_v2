# Bedrohungsmodell

Ticket: ERL-159. Stand: 1.1.2027. Entwurf, noch nicht abgenommen.

## Rahmen

Mark betreibt eine Instanz für Familie und Freunde. Wer will, betreibt den Code selbst. Noch gibt es weder Anmeldung noch Verschlüsselung noch Daten: Vieles unten ist Vorgabe für den Bau (ERL-177, ERL-178).

**Versprechen an die Nutzer, gültig erst wenn gebaut und geprüft:**

> Deine Daten werden auf deinem Gerät verschlüsselt. Der Betreiber kann sie nicht lesen.

Dazu gehört offen gesagt:

- Die App kommt vom Betreiber. Veränderter Code könnte mitlesen.
- Der Betreiber sieht, wer sich wann anmeldet und wie gross die Datenpakete sind.
- Wer die KI nutzt, schickt dem KI-Anbieter, was in der Frage steht.
- Passkey und Recovery-Code verloren heisst Daten verloren.

## Wo welche Daten liegen

| Daten | Wo | Lesbar für |
| --- | --- | --- |
| Finanzdaten im Klartext | Browser des Nutzers | Nutzer und jeder Code, der dort läuft |
| Verschlüsselte Pakete, gesperrte Schlüssel | D1 (EU) | niemanden ohne Passkey oder Recovery-Code |
| Konto, Zeitpunkte, Paketgrössen, IP-Adressen | Worker, D1, Cloudflare | Betreiber, Cloudflare |
| Export als Excel | Gerät oder Ablage des Nutzers | wer diese Datei hat |
| KI-Anfragen | beim KI-Anbieter | KI-Anbieter |
| Code, Tickets, Testdaten | GitHub (öffentlich), Linear | GitHub: alle |

## Die zehn wichtigsten Risiken

| Nr. | Risiko | Massnahme | Stand |
| --- | --- | --- | --- |
| 1 | Ein Agent oder eine gekaperte Sitzung bringt Code nach Produktion, den Mark nicht freigegeben hat | Admin-Ausnahme abschalten, Agenten ohne Marks Anmeldung, Freigabe nur mit zweitem Faktor | **offen** (ERL-175). Heute nur eine Regel |
| 2 | Ein Agent mit Zugang zu Cloudflare löscht, verändert oder rollt in der Produktion etwas ohne Auftrag aus | Produktion nur auf ausdrückliche Freigabe, Datenbank nicht anfassen, Sicherung (Nr. 10) | **bewusst getragen** (Mark, 1.1.2027): Wer baut, hat Zugang. Die Verschlüsselung schützt den Inhalt in der Datenbank, nicht vor Löschen |
| 3 | Marks GitHub- oder Cloudflare-Konto wird übernommen | zweiter Faktor, Wiederherstellungscodes offline | zweiter Faktor aktiv (Angabe Mark, 1.1.2027) |
| 4 | Schadcode im Browser (fremdes Paket, eingeschleuster Text) | CSP ohne fremde Skripte, wenige Pakete, Lockfile, CodeQL, Dependabot | teilweise. CSP und monatliche Updates stehen, Dependabot-Sicherheitsupdates sind aus |
| 5 | Ein fremder Beitrag im offenen Repo schmuggelt Code ein | Freigabe durch Mark, Prüfungen ohne Schlüssel, keine Self-hosted Runner | steht, mit Lücke aus Nr. 1 |
| 6 | Fehler in der Verschlüsselung | nur WebCrypto und geprüfte Bibliotheken, Test "Server bekommt nie Klartext", externe Sicht vor 1.0 | offen (ERL-177). Die externe Sicht ist nicht geklärt, Budget dafür gibt es keines |
| 7 | Ein Haushalt liest, überschreibt oder löscht die Daten eines anderen | jede Anfrage prüft die Zugehörigkeit, Tests mit zwei Haushalten | offen (ERL-178) |
| 8 | Bei der Einladung wird ein fremder Schlüssel untergeschoben, auch durch den Server | einladende Person bestätigt, beide vergleichen eine Prüfzahl | offen (ERL-178) |
| 9 | Passkey und Code verloren, oder das Google- oder Apple-Konto mit dem Passkey übernommen | neuer Code nach Wiederherstellung, Erinnerung an den Export, Hinweis zum Kontoschutz | offen (ERL-177) |
| 10 | Daten gelöscht, beschädigt oder auf alten Stand zurückgesetzt | D1 Time Travel, tägliche Sicherung, Rückspielen üben, Client erkennt alte Stände | offen. Nur Time Travel von Cloudflare ist da |

Bewusst getragen: Wer ein entsperrtes Gerät in die Hand bekommt, sieht, was die App anzeigt. Dagegen hilft nur eine Sperre nach Inaktivität.

## Zugangsschlüssel

Nur Namen und Zweck. Rechte laut Einrichtung, nicht einzeln nachgeprüft.

| Schlüssel | Liegt in | Zweck und Rechte | Erneuern |
| --- | --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` (test) | GitHub Environment `test` | Ausrollen, Editor nur für `budget-v2-test` | Cloudflare, neu erstellen und ersetzen |
| `CLOUDFLARE_API_TOKEN` (production) | GitHub Environment `production` | Ausrollen, Editor nur für `budget-v2`. Wer ihn hat, kann Code ausrollen, der an die Datenbank kommt | ebenso |
| `APP_ID`, `APP_PRIVATE_KEY` | GitHub Environment `agenten` | Bot: Inhalte und Pull Requests schreiben | GitHub App, neuer Schlüssel |
| `CLAUDE_CODE_OAUTH_TOKEN` | `agenten` | Bauen und Review, Zugang zum Claude-Abo | `claude setup-token` |
| `GEMINI_API_KEY` | `agenten` | Review, ohne Abrechnungskonto | Google AI Studio |
| `LINEAR_API_KEY` | `agenten` | Tickets des Teams lesen, ändern, kommentieren | Linear, Settings |
| `LINEAR_WEBHOOK_SECRET` | Worker der Brücke | prüft, dass der Aufruf von Linear kommt | Webhook in Linear neu anlegen |
| `GITHUB_APP_ID`, `GITHUB_APP_PRIVATE_KEY` | Worker der Brücke | zweite App, nur Recht "Actions" | GitHub App, neuer Schlüssel |

Bei Verdacht sofort widerrufen, dann ersetzen. Ein fester Erneuerungsrhythmus ist nicht festgelegt.

## Vor dem ersten fremden Haushalt

1. Risiko 1 geschlossen, Risiko 10 mit geübtem Rückspielen.
2. Eigene, neutrale Domain. Passkeys hängen an ihr.
3. Verschlüsselung gebaut, mit Tests, und von jemandem angesehen, der sie nicht geschrieben hat.
4. Datenschutzerklärung und Ablauf bei einer Datenpanne. Mit der gehosteten Instanz ist Mark verantwortlich. Das gehört von einer Fachperson geprüft.
5. Meldeweg für Schwachstellen eingeschaltet. `SECURITY.md` verweist darauf, im Repo ist er heute aus.
