# Jira with acli

Checked against acli 1.3.22-stable and 1.3.39-stable. Trust `acli jira --help` over this table if they differ.

| Group | Commands |
|---|---|
| `workitem` | `search`, `view`, `create`, `create-bulk`, `edit`, `clone`, `assign`, `transition`, `archive`, `unarchive`, `delete`, `comment`, `attachment`, `link`, `watcher`, `list-watchers` |
| others | `board`, `dashboard`, `field`, `filter`, `project`, `sprint`, `auth` |

Jira has `workitem search`, so start there. Do not walk anything. Add `--json` to read commands for scripting.

The classes below cover only the verbs this file names. They are unverified: `acli jira workitem --help` was not run for this file, so trust the help output if it differs.

- Read only: `workitem search`, `workitem view`, `workitem list-watchers`. The groups `board`, `dashboard`, `field`, `filter`, `project` and `sprint` are also read only as groups. This file does not name their subcommands, so confirm with the user before you run a subcommand it does not name.
- Writes: `workitem create`, `create-bulk`, `edit`, `clone`, `assign`, `transition`, `archive`, `unarchive`, `delete`. Confirm with the user before you run one, unless they asked for that write.
- Not classified: `workitem comment`, `attachment`, `link` and `watcher` are named only as groups. They may have read subcommands, but this file does not say which. Confirm with the user before you run any of their subcommands.
- `auth status` is the check in SKILL.md. Any other `auth` subcommand needs confirmation.
- Any verb this file does not name needs confirmation before you run it.
