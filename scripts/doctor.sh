#!/usr/bin/env bash
missing=0

check() {
  if command -v "$1" >/dev/null 2>&1; then
    printf 'ok      %s\n' "$1"
  else
    printf 'FEHLT   %s: %s\n' "$1" "$2"
    missing=1
  fi
}

check git "xcode-select --install"
check node "nvm install --lts"
check pnpm "corepack enable pnpm"
check gh "brew install gh"
check claude "curl -fsSL https://claude.ai/install.sh | bash"
check agy "curl -fsSL https://antigravity.google/cli/install.sh | bash"

if command -v gh >/dev/null 2>&1; then
  if gh auth status >/dev/null 2>&1; then
    printf 'ok      gh angemeldet\n'
  else
    printf 'FEHLT   gh Anmeldung: gh auth login\n'
    missing=1
  fi
fi

review_dir="$(cd "$(dirname "$0")/../.." && pwd)/budget_v2-review"
if [ -e "$review_dir/.git" ]; then
  printf 'ok      Review-Ordner\n'
else
  printf 'FEHLT   Review-Ordner: git worktree add --detach ../budget_v2-review origin/main\n'
  missing=1
fi

exit "$missing"
