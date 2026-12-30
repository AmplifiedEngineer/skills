#!/bin/sh
set -eu
force=0
case "${1:-}" in
  --force) force=1 ;;
  "") ;;
  *)
    echo "usage: install-codex-agents.sh [--force]" >&2
    exit 2
    ;;
esac
root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
src="$root/agents"
codex_home="${CODEX_HOME:-$HOME/.codex}"
dest="$codex_home/agents"
record_dir="$codex_home/igorjs-agents-installed"
prefix="igorjs-"
mkdir -p "$dest" "$record_dir"
edited() {
  [ -f "$1" ] && ! { [ -f "$2" ] && cmp -s "$1" "$2"; }
}
status=0
for file in "$src"/*.toml; do
  [ -e "$file" ] || continue
  name="$prefix$(basename -- "$file")"
  target="$dest/$name"
  record="$record_dir/$name"
  if ! cmp -s "$file" "$target" 2>/dev/null && edited "$target" "$record" && [ "$force" -eq 0 ]; then
    echo "refused: $target was edited. Run with --force to replace it." >&2
    status=1
    continue
  fi
  cp "$file" "$target"
  cp "$file" "$record"
  echo "installed: $target"
done
exit "$status"
