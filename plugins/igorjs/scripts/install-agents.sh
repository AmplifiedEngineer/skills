#!/bin/sh
set -eu
force=0
case "${1:-}" in
  --force) force=1 ;;
  "") ;;
  *)
    echo "usage: install-agents.sh [--force]" >&2
    exit 2
    ;;
esac
plugin_root=$(CDPATH= cd -- "$(dirname -- "$0")/.." && pwd)
source_dir="$plugin_root/agent-sources"
claude_home="${CLAUDE_CONFIG_DIR:-$HOME/.claude}"
codex_home="${CODEX_HOME:-$HOME/.codex}"
install_set() {
  extension=$1
  destination=$2
  record_dir=$3
  mkdir -p "$destination" "$record_dir"
  for source in "$source_dir"/*."$extension"; do
    [ -e "$source" ] || continue
    name=$(basename -- "$source")
    target="$destination/$name"
    record="$record_dir/$name"
    if [ -f "$target" ] && ! cmp -s "$source" "$target"; then
      if [ ! -f "$record" ] || ! cmp -s "$target" "$record"; then
        if [ "$force" -eq 0 ]; then
          echo "refused: $target already exists or was edited. Run with --force to replace it." >&2
          return 1
        fi
      fi
    fi
    cp "$source" "$target"
    cp "$source" "$record"
    echo "installed: $target"
  done
}
install_set md "$claude_home/agents" "$claude_home/igorjs-agents-installed" || exit $?
install_set toml "$codex_home/agents" "$codex_home/igorjs-agents-installed" || exit $?
