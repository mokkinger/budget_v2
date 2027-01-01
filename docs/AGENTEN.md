# Agenten auf GitHub: Entwurf

Tickets: ERL-187 (Automatik), ERL-175 (Identität und Schutz). Stand: 1.1.2027. Stufen 1 und 2 laufen. Stufe 3 ist als erster Teil gebaut: Brücke und `build.yml`, Bauer ist nur Claude, eine Runde. Offen: Gemini als Bauer, zweite Runde nach Review-Funden, Ausrollen des Workers über die Pipeline.

Der Auftrag liegt für einen Tag als Datei am Lauf. Das Repo ist öffentlich, also gehört in Tickets von Budget v2 nichts Vertrauliches.

## Ziel

Mark stellt in Linear ein Ticket auf "Good to build". Ein Agent baut auf GitHub, der andere reviewt. Mark liest, gibt frei und mergt. Der Mac darf aus sein.

## Ablauf

1. Claude führt das Ticket im Gespräch nach: Akzeptanzkriterien, Abhängigkeiten, Bauer (Label `bauen:claude` oder `bauen:gemini`, ohne Label baut Claude), Vorschau (Label `vorschau`).
2. Status "Good to build": Mark setzt ihn in Linear selbst oder sagt Claude im Chat für ein bestimmtes Ticket ja. Ohne dieses Ja setzt Claude ihn nie.
3. **Start:** Linear meldet die Statusänderung sofort an einen kleinen Cloudflare Worker, der den GitHub-Workflow startet. Der Workflow prüft den Status selbst in Linear. Blockierte Tickets bleiben liegen. Das Ticket geht auf "In Progress".
4. **Bauen:** Der Agent arbeitet auf dem Stand von `main` und liefert nur eine Änderungsdatei. Dieser Job darf nicht ins Repo schreiben.
5. **Veröffentlichen:** Ein Job ohne KI legt Branch und Pull Request unter der Bot-Identität an. CI läuft.
6. **Review:** Der Workflow startet nach grüner CI und läuft von `main` aus, nur so erreicht er die Schlüssel. Der andere Agent liest den Diff ohne Vorgeschichte. Er führt keinen Code aus dem Pull Request aus, seine Regeln kommen von `main`.
7. Funde gehen an den Bauer zurück, höchstens zwei Runden. Danach entscheidet Mark.
8. **Vorschau**, falls gewünscht: erst nach dem Review, nur mit Testdaten.
9. Ticket auf "In Review". Mark gibt frei und mergt. Test rollt automatisch aus, Produktion bleibt ein eigener Start mit Freigabe.

## Brücke von Linear zu GitHub

Linear-Webhook an einen eigenen Worker, der den Workflow startet. Ohne Verzug, vom Handy wie aus dem Chat.

- Der Worker prüft die Signatur von Linear.
- Er hält nur den Schlüssel einer zweiten, kleinen GitHub-App mit dem einen Recht "Actions". Ein falscher Aufruf startet höchstens einen Lauf, und der baut nur, was in Linear auf "Good to build" steht.
- Ersatz, falls der Webhook ausfällt: "Run workflow" von Hand oder durch Claude aus dem Chat.
- Linears eigene Agenten werden nicht genutzt. Es arbeiten nur Claude und Gemini.

## Identität und Schutz

- Eine eigene **GitHub-App** für die Agenten. Rechte: Inhalte und Pull Requests schreiben. Keine Administration, keine Workflow-Dateien.
- `CODEOWNERS`: alles gehört Mark. Regelsatz `main`: eine Freigabe, vom Code Owner, neue Commits heben sie auf. So zählt die Zustimmung eines Agenten nicht.
- Marks eigene Pull Requests (auch aus Claude-Sitzungen und vom Mac) kann er nicht selbst freigeben. Dafür zwei Regelsätze: Der für die Freigabe erlaubt Administratoren eine Ausnahme **nur über Pull Requests**. Der für die CI-Prüfungen hat keine Ausnahme.
- Alle Schlüssel liegen in einem Environment `agenten`, nur für `main`. Nur Marks Repo, nie Forks.
- `AGENTS.md`: Rollen nach Aufgabe (Bauer, Reviewer) statt nach Anbieter.
- Not-Aus: Workflow im Reiter "Actions" deaktivieren.

## Was der Entwurf nicht löst

- Claude-Sitzungen im Chat arbeiten unter Marks Konto. Sie könnten den Status setzen, mit der Ausnahme oben mergen und die Produktion freigeben. Dass sie es nicht tun, ist eine Regel und keine Sperre. Die Bot-Identität schützt nur die Läufe auf GitHub.
- Der Bauer führt Code in einem Job aus, in dem sein Modell-Schlüssel liegt. Beim Claude-Token ist das der Zugang zum Abo. Bei Verdacht sofort widerrufen.

## Kosten

Ziel: keine neuen Kosten.

- **GitHub:** Standard-Runner sind für öffentliche Repos kostenlos.
- **Claude:** Abo Pro. Token aus `claude setup-token`, Modell fest auf Sonnet. Die Läufe teilen sich das Limit mit Marks Chat. Max, falls das nicht reicht.
- **Gemini:** API-Schlüssel ohne Abrechnungskonto (Free Tier, Flash-Modelle). So kann nichts verrechnet werden, am Limit schlägt der Lauf fehl. Ob ein Bau darin Platz hat, zeigt erst die Messung. Das Abo der Gemini-App deckt Läufe auf GitHub-Runnern nicht ab.
- **Worker:** im kostenlosen Cloudflare-Rahmen.

## Bau in vier Stufen

| Stufe | Inhalt | Nutzen |
| --- | --- | --- |
| 1 | App, `CODEOWNERS`, Regelsatz, Environment `agenten` | Schutz steht |
| 2 | Automatisches Review für jeden Pull Request | kein Review mehr von Hand |
| 3 | Bauen aus Linear, mit Webhook und Worker | Start vom Handy und aus dem Chat |
| 4 | Vorschau pro Ticket | klicken vor dem Merge |

Jede Stufe ist ein eigener Pull Request. Pipeline und Regeln gibt Mark persönlich frei.

## Was Mark anlegt

- [ ] GitHub-App für die Agenten erstellen und im Repo installieren
- [ ] Zweite GitHub-App für den Worker, nur Recht "Actions"
- [ ] Environment `agenten` mit `APP_ID`, `APP_PRIVATE_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `GEMINI_API_KEY`, `LINEAR_API_KEY`
- [ ] Linear-Schlüssel: nur Team Erlenweg, lesen, Tickets ändern, kommentieren
- [ ] Linear-Webhook und Status "Good to build"

## Noch zu prüfen beim Bauen

- `agy` im Runner mit API-Schlüssel, inklusive Rechteabfragen
- Vorschau pro Pull Request bei Cloudflare, ohne die Testumgebung zu überschreiben
- Welche Gemini-Modelle und Limits das Free Tier für `agy` hergibt
