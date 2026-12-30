# Werkbank auf dem Mac

VS Code mit zwei Terminals: Claude entwickelt, Gemini reviewt in einem eigenen Ordner.

## Einmal einrichten

Alle Befehle auf dem Mac.

```bash
git clone https://github.com/mokkinger/budget_v2 ~/Projects/budget_v2
cd ~/Projects/budget_v2
git worktree add --detach ../budget_v2-review origin/main
./scripts/doctor.sh
```

`doctor.sh` nennt für alles, was fehlt, den Befehl. Danach `claude` und `agy` je einmal starten und anmelden.

## Täglich

`~/Projects/budget_v2` in VS Code öffnen, dann `Cmd+Shift+P`, "Tasks: Run Task", "Werkbank öffnen".

## Review auslösen

In einem normalen Terminal im Review-Ordner den Stand holen, `<nr>` ist die Nummer des Pull Requests:

```bash
cd ~/Projects/budget_v2-review
gh pr checkout <nr> --detach
```

Dann `agy` neu starten und eingeben:

```
Lies REVIEW.md und AGENTS.md von origin/main. Reviewe Pull Request <nr> gegen origin/main.
```

Die Rückfragen von `agy` zu Befehlen eingeschaltet lassen. `--dangerously-skip-permissions` wird nicht verwendet.

## Grenzen

- Das Review läuft von Hand. GitHub erzwingt es noch nicht.
- Später läuft es als Pflicht-Check in der CI. Dafür braucht es einen API-Schlüssel, der Geld kosten kann.
