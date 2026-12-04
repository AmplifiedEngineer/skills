#!/bin/sh
# Copies the ae Codex agents into Codex's agent folder. A file that differs from the shipped copy is
# kept unless --force is given, so a user's own edits are not replaced by accident.
set -eu

force=0
case "${1:-}" in
  --force) force=1 ;;
  "") ;;
  *) echo "usage: install.sh [--force]" >&2; exit 2 ;;
esac

# Codex reads every agent from one shared folder, so the prefix keeps ours apart from the user's.
prefix="ae-"
here=$(cd "$(dirname "$0")" && pwd)
src="$here/../../../agents"
dest="${CODEX_HOME:-$HOME/.codex}/agents"
if [ ! -d "$src" ]; then
  echo "agents folder not found: $src. Install the ae plugin and run this script from it." >&2
  exit 1
fi
mkdir -p "$dest"

status=0
for file in "$src"/*.toml; do
  target="$dest/$prefix$(basename "$file")"
  if [ -f "$target" ] && [ "$force" -eq 0 ] && ! cmp -s "$file" "$target"; then
    echo "refused: $target differs from the shipped agent. Run with --force to replace it." >&2
    status=1
    continue
  fi
  cp "$file" "$target"
  echo "installed: $target"
done
exit "$status"
