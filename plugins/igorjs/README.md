# IgorJS Engineering

An optional engineering add-on for Claude Code and Codex. It packages ten shared skills and ten specialist agents.

Install the plugin from the `igorjs` marketplace entry. Claude Code loads Markdown agent definitions from this plugin. Codex loads the same skills from the plugin and installs generated TOML agents through `scripts/install-codex-agents.sh` included with this plugin.

Agent Markdown files are canonical. Run `node scripts/build-agents.mjs` from this plugin folder after editing them.
