# Amplified Engineer Skills

Agent Skills for Claude Code and Codex. Install them together as the `ae` plugin, or copy one skill on its own.

## Skills

With the plugin installed, use `/ae:plan` in Claude Code or `$ae:plan` in Codex. The last column shows the commands for each skill. The skills marked "Other skills" load on their own.

| Skill | Called by | What it does | Call it with |
|---|---|---|---|
| `plan` | You | Decides which documents a task needs (plan, spec, ADR, PRD or report) and writes them. Runs architecture reviews, reconstructs undocumented designs and detects architecture drift. | `/ae:plan` or `$ae:plan` |
| `implement` | You | Executes an approved plan or spec, one ledger item at a time, with focused verification, architecture checks and a handover. | `/ae:implement` or `$ae:implement` |
| `research` | You, or the plan, implement, review and audit skills | Finds project information across repositories, issue trackers and documentation, and answers with sources. Can survey a repository or trace how code works, with cited facts. | `/ae:research` or `$ae:research` |
| `review` | You | Reviews a pull request (alone or in a stack), a branch or a diff. Each finding has the exact code, the failure it causes and one fix. | `/ae:review` or `$ae:review` |
| `commit` | You | Commits finished work with a conventional-commit message and pushes the branch, using plain git. | `/ae:commit` or `$ae:commit` |
| `pr` | You | Opens a draft pull request with a conventional-commit title and a short body, and finishes it on request (review, fix, ready, merge), using plain git and gh. | `/ae:pr` or `$ae:pr` |
| `atlassian` | You, or any skill when a task names a Jira key or a Confluence page | Reaches Jira and Confluence through the Atlassian MCP server, `acli` or `twg`, in that order. | `/ae:atlassian` or `$ae:atlassian` |
| `audit` | You | Audits a whole repository in four read-only phases, with a `file:line` citation for every finding. | `/ae:audit` or `$ae:audit` |
| `pr-comments` | You | Works through the unresolved review comments on a pull request. Posts replies only after you approve them. | `/ae:pr-comments` or `$ae:pr-comments` |
| `debug` | You | Finds the root cause of a bug, failing test or unexpected behaviour before any code changes. | `/ae:debug` or `$ae:debug` |
| `fix` | You | Fixes one small, well-understood bug with a failing test first. Stops and points to `plan` when the fix grows. | `/ae:fix` or `$ae:fix` |
| `handoff` | You | Saves a session handoff to `.ae/handoff.md`, or loads it in a fresh session. | `/ae:handoff` or `$ae:handoff` |
| `install-agents` | You, in Codex | Installs the ae agents into Codex. Claude Code gets them from the plugin, so it does not need this skill. | `$ae:install-agents` |
| `delegation` | Other skills | When to hand work to a subagent, which ae agent to pick, what the brief holds and how to check the result. | Not called directly |
| `writing-style` | Other skills | The plain, simple-English rules for any prose a person reads. | Not called directly |
| `engineering-standards` | Other skills | Guard rails for code design, commits, PRs, testing and deployment. | Not called directly |
| `distributed-systems` | You, or technical skills and agents | Designs and reviews durable workflows with retries, ordering, consistency, recovery and bounded resources. | `/ae:distributed-systems` or `$ae:distributed-systems` |
| `benchmark` | You or reviewers | Compares workloads, variance and measurement limits. | `/ae:benchmark` or `$ae:benchmark` |
| `rust` | You or agents | Covers ownership, errors, APIs, async, concurrency, performance, unsafe code and FFI. | `/ae:rust` or `$ae:rust` |
| `typescript` | You or agents | Covers inference, runtime validation, promises, performance and package exports. | `/ae:typescript` or `$ae:typescript` |

## Install

Install AE from the [Amplified Engineer marketplace](https://github.com/amplifiedengineer/marketplace).

### Claude Code

If you already added the marketplace for `playbook`, run only the install command.

```sh
claude plugin marketplace add amplifiedengineer/marketplace
claude plugin install ae@amplifiedengineer
```

### Codex

If you previously added `amplifiedengineer/skills` as a marketplace, run `codex plugin marketplace remove amplifiedengineer` first. Both sources use the same marketplace name.

```sh
codex plugin marketplace add amplifiedengineer/marketplace
codex plugin add ae@amplifiedengineer
```

The existing `ae:` agents can load the technical skills when a task needs them.

## Agents

The plugin ships ten subagents in `plugins/ae/agents/`: explorer, reviewer, cheap-checker, review-triage, critic, fact-checker, test-reviewer, writer, auditor and builder. Each one runs in its own context with its own model and effort. Claude Code loads them from the plugin as `ae:<name>`. Codex cannot load agents from a plugin, so run `$ae:install-agents` once in Codex, and again after each plugin update. It installs them with the same `ae:<name>` names, in files named `ae-<name>.toml`.

Each agent has one Markdown file and a Codex TOML file generated from it. Edit only the Markdown file, then run `node .github/scripts/build-agents.mjs`. Never edit a TOML file by hand: the check fails when it differs from the generated output.

## Manual install

Copy `plugins/ae/skills/<name>/` into one of these locations:

- Claude Code, project-level: `.claude/skills/<name>/`
- Codex, project-level: `.agents/skills/<name>/`
- Codex, user-level: `~/.agents/skills/<name>/`

The shared `SKILL.md` and supporting files work in both hosts. The optional `openai.yaml` file in a skill's `agents` folder holds Codex UI metadata. The `install-agents` skill works only from a full plugin install, because it reads the plugin's `agents` folder.

## Releases

A merge to main is a release when it changes a skill or an agent. Release notes are on the [releases page](https://github.com/AmplifiedEngineer/skills/releases).

## Licence

Apache-2.0. See the `LICENSE` file.
