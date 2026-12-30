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

Der Review-Ordner bleibt auf `main`. Der Pull Request wird dort nie ausgecheckt, weil `agy` die Regeln aus dem Ordner lädt und sonst die geänderten Regeln des Pull Requests befolgen würde.

```bash
cd ~/Projects/budget_v2-review
git fetch origin
git checkout --detach origin/main
agy
```

Dann eingeben, `<nr>` ist die Nummer des Pull Requests:

```
Lies REVIEW.md und AGENTS.md. Reviewe Pull Request <nr> gegen origin/main, ohne ihn auszuchecken.
```

Die Rückfragen von `agy` zu Befehlen eingeschaltet lassen und `gh` nie dauerhaft erlauben. `--dangerously-skip-permissions` wird nicht verwendet.

## Grenzen

- Das Review läuft von Hand. GitHub erzwingt es noch nicht.
- Alle Werkzeuge nutzen noch die `gh`-Anmeldung des Maintainers, also mit Administratorrechten. Eine eigene Identität für Agenten folgt (ERL-175).
- Später läuft es als Pflicht-Check in der CI. Dafür braucht es einen API-Schlüssel, der Geld kosten kann.
