# IgorJS Engineering

An optional engineering add-on for Claude Code and Codex. It packages ten shared skills and ten specialist agents.

Install the plugin from the `igorjs` marketplace entry. Claude Code and Codex load the same skills from the plugin. Run `scripts/install-agents.sh` to install matching agent definitions with bare names in both user agent directories. This keeps Claude Code from adding the plugin namespace to these agent names.

Agent Markdown files are canonical. Run `node scripts/build-agents.mjs` from this plugin folder after editing them.
