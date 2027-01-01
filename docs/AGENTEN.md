# Agenten auf GitHub: Entwurf

Tickets: ERL-187 (Automatik), ERL-175 (Identität und Schutz). Stand: 1.1.2027, noch nichts davon gebaut.

## Ziel

Mark stellt in Linear ein Ticket auf "Good to build". Ein Agent baut auf GitHub, der andere reviewt. Mark liest, gibt frei und mergt. Der Mac darf aus sein.

## Ablauf

1. Claude führt das Ticket im Gespräch nach: Akzeptanzkriterien, Abhängigkeiten, Bauer (Label `bauen:claude` oder `bauen:gemini`, ohne Label baut Claude), Vorschau (Label `vorschau`).
2. Mark setzt den Status "Good to build".
3. **Abholen:** Ein GitHub-Workflow fragt Linear alle 15 Minuten ab. Sofort geht es mit "Run workflow". Blockierte Tickets bleiben liegen. Das Ticket geht auf "In Progress".
4. **Bauen:** Der Agent arbeitet auf dem Stand von `main` und liefert nur eine Änderungsdatei. Dieser Job darf nicht ins Repo schreiben.
5. **Veröffentlichen:** Ein Job ohne KI legt Branch und Pull Request unter der Bot-Identität an. CI läuft.
6. **Review:** Der Workflow startet von `main` aus, nur so erreicht er die Schlüssel. Der andere Agent liest den Diff ohne Vorgeschichte. Er führt keinen Code aus dem Pull Request aus, seine Regeln kommen von `main`.
7. Funde gehen an den Bauer zurück, höchstens zwei Runden. Danach entscheidet Mark.
8. **Vorschau**, falls gewünscht: erst nach dem Review, nur mit Testdaten.
9. Ticket auf "In Review". Mark gibt frei und mergt. Test rollt automatisch aus, Produktion bleibt ein eigener Start mit Freigabe.

## Brücke von Linear zu GitHub

| Weg | Dafür | Dagegen | Urteil |
| --- | --- | --- | --- |
| GitHub fragt Linear ab | kein neuer Dienst, keine öffentliche Adresse | bis 15 Minuten Verzug, geplante Läufe können sich verspäten | **Start damit** |
| Linear-Webhook an eigenen Worker | sofort | eigener Dienst, der einen GitHub-Schlüssel hält | später, falls der Verzug stört |
| Linear Automations und Coding Sessions | fertig eingebaut | kostet AI Credits, wir steuern Bauer und Reviewer nicht selbst | nein |

GitHub schaltet geplante Läufe in öffentlichen Repos ab, wenn 60 Tage nichts passiert. Dann einmal wieder einschalten.

## Identität und Schutz

- Eine eigene **GitHub-App** für die Agenten. Rechte: Inhalte und Pull Requests schreiben. Keine Administration, keine Workflow-Dateien.
- `CODEOWNERS`: alles gehört Mark. Regelsatz `main`: eine Freigabe, vom Code Owner, neue Commits heben sie auf. So zählt die Zustimmung eines Agenten nicht.
- Marks eigene Pull Requests (auch aus Claude-Sitzungen und vom Mac) kann er nicht selbst freigeben. Dafür zwei Regelsätze: Der für die Freigabe erlaubt Administratoren eine Ausnahme **nur über Pull Requests**. Der für die CI-Prüfungen hat keine Ausnahme.
- Alle Schlüssel liegen in einem Environment `agenten`, nur für `main`. Nur Marks Repo, nie Forks.
- `AGENTS.md`: Rollen nach Aufgabe (Bauer, Reviewer) statt nach Anbieter.
- Not-Aus: Workflow im Reiter "Actions" deaktivieren.

## Was der Entwurf nicht löst

- Claude-Sitzungen im Chat arbeiten unter Marks Konto. Sie könnten den Status setzen, mit der Ausnahme oben mergen und die Produktion freigeben. Dass sie es nicht tun, ist eine Regel und keine Sperre. Die Bot-Identität schützt nur die Läufe auf GitHub.
- Der Bauer führt Code in einem Job aus, in dem sein Modell-Schlüssel liegt. Darum Ausgabenlimits.

## Kosten

- **GitHub:** Standard-Runner sind für öffentliche Repos kostenlos.
- **Claude:** API-Schlüssel aus der Claude Console, aufgerufen als `claude -p`. Max, Ultra und Team enthalten monatliches API-Guthaben, das so nutzbar ist. Die fertige GitHub Action zählt dagegen als Claude Code und zieht von den Abo-Limits.
- **Gemini:** API-Schlüssel aus Google AI Studio, Abrechnung nach Verbrauch. Rechenbeispiel mit 2 und 12 Dollar pro Million Token (Gemini 3.1 Pro): Review rund 0.50 Dollar, Bauen rund 5 Dollar. Die Token-Mengen sind geschätzt (0.2 Mio. pro Review, 2 Mio. pro Bau). Nach den ersten Läufen durch gemessene Werte ersetzen.
- Für beide ein monatliches Limit setzen, bevor der erste Lauf startet.

## Bau in vier Stufen

| Stufe | Inhalt | Nutzen |
| --- | --- | --- |
| 1 | App, `CODEOWNERS`, Regelsatz, Environment `agenten` | Schutz steht |
| 2 | Automatisches Review für jeden Pull Request | kein Review mehr von Hand |
| 3 | Bauen aus Linear | Start vom Handy |
| 4 | Vorschau pro Ticket | klicken vor dem Merge |

Jede Stufe ist ein eigener Pull Request. Pipeline und Regeln gibt Mark persönlich frei.

## Was Mark anlegt

- [ ] GitHub-App erstellen und im Repo installieren
- [ ] Environment `agenten` mit `APP_ID`, `APP_PRIVATE_KEY`, `ANTHROPIC_API_KEY`, `GEMINI_API_KEY`, `LINEAR_API_KEY`
- [ ] Linear-Schlüssel: nur Team Erlenweg, lesen, Tickets ändern, kommentieren
- [ ] Status "Good to build" in Linear anlegen
- [ ] Ausgabenlimits bei Anthropic und Google

## Noch zu prüfen beim Bauen

- `agy` im Runner mit API-Schlüssel, inklusive Rechteabfragen
- Vorschau pro Pull Request bei Cloudflare, ohne die Testumgebung zu überschreiben
- Ob sich das Gemini-Limit hart setzen lässt oder nur warnt
