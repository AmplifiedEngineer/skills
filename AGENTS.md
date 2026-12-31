# Agent instructions

This repository is a plugin that ships the Agent Skills listed under Layout for Claude Code and Codex.

## Layout

Only the `plugins/ae/` folder ships to people who install the plugin. Checks, tests, evals and workflows stay at the repository root and are never installed.

- `plugins/ae/`: the plugin, name `ae`. This is the whole install.
- `plugins/ae/plugin.json`: the Codex plugin manifest.
- `plugins/ae/.claude-plugin/plugin.json`: the Claude Code plugin manifest, same name and version.
- `plugins/ae/skills/`: one directory per skill, each with a `SKILL.md`.
- `plugins/ae/agents/`: one `<name>.md` per subagent, the source for both hosts, and a generated `<name>.toml` beside it for Codex. Both hosts name each agent `ae:<name>`.

Never edit a `plugins/ae/agents/*.toml` file by hand. Edit the `.md` file, then run `node .github/scripts/build-agents.mjs` and commit both files. The check fails when a TOML file differs from the generated output.
- `plugins/ae/LICENSE`: a copy of the root `LICENSE`, so the installed plugin carries its licence. The check fails if the two differ.
- `.claude-plugin/marketplace.json`: the Claude Code marketplace, name `amplifiedengineer`. Its plugin source is `./plugins/ae`. The smoke test installs from it. Users install from [amplifiedengineer/marketplace](https://github.com/amplifiedengineer/marketplace), which lists `ae` from this repository's default branch beside `playbook`.
- `.agents/plugins/marketplace.json`: the Codex marketplace, same name and the same source. The smoke test installs from it. Codex users install from the same central marketplace as Claude Code users.
- `.github/`: workflows, checks, tests and evals.
- `README.md`, `LICENSE`, `AGENTS.md`, `CLAUDE.md`: repository files, not shipped.

Do not put development files inside `plugins/ae/`. The smoke test fails if an installed plugin holds a `.github` or `evals` folder.

## Skills

The technical skills `rust`, `typescript`, `distributed-systems` and `benchmark` work directly and through engineering-standards. They inherit the caller's model and effort. Keep detailed language rules in the matching topic reference.

- `plugins/ae/skills/plan`: user-facing. Discovery, design, reviews and handover. A handover plan groups its increments into Segments (one pull request each) and passes a three-phase quality gate before approval. On approval the skill creates the implementation ledger in `.ae/ledger/`.
- `plugins/ae/skills/implement`: user-facing. Scoped code changes and verification. It works through the ledger one item at a time, marks each when done, and delivers each Segment as its own branch and draft pull request.
- `plugins/ae/skills/research`: user-facing. Finds project information and answers with sources. Its repo survey mode returns cited facts about a repository. Its code investigation mode answers how code works, with `file:line` evidence. Both save a note to `.ae/research/`, and `scripts/check-citations.mjs` checks its citations. The plan, implement, review and audit skills also call it.
- `plugins/ae/skills/review`: user-facing. Reviews a pull request (alone or in a stack), a branch or a diff and reports checked findings.
- `plugins/ae/skills/commit`: user-facing. Commits finished work with a conventional message and pushes the branch, with plain git.
- `plugins/ae/skills/pr`: user-facing. Opens a draft pull request and, when asked, finishes it: self-review with the review skill, fixes, ready and merge. Plain git and gh. It loads the writing-style and engineering-standards skills.
- `plugins/ae/skills/atlassian`: user-facing. Reaches Jira and Confluence through the Atlassian MCP server, acli or twg, in that order. Call it when a task names a Jira key or a Confluence page.
- `plugins/ae/skills/audit`: user-facing. A read-only, four-phase whole-repo audit with `file:line` citations. It pins `model: opus` and `effort: high`.
- `plugins/ae/skills/pr-comments`: user-facing. Works through unresolved review comments on a pull request with gh, and posts replies only after approval.
- `plugins/ae/skills/debug`: user-facing. Finds the root cause of a bug before any fix, then makes the small fix or points to the plan skill for a bigger change.
- `plugins/ae/skills/fix`: user-facing. Fixes one small, well-understood bug with a failing test first. It stops and points to the plan skill when the fix grows.
- `plugins/ae/skills/handoff`: user-facing. Saves a session handoff to `.ae/handoff.md` with facts from git, or loads it and compares it with the repo.
- `plugins/ae/skills/install-agents`: user-facing. Installs the ae agents into the Codex agents folder. Claude Code gets them from the plugin.
- `plugins/ae/skills/delegation`: loaded by other skills and by the agent, not called by users. When to start a subagent, which ae agent to pick, what the brief must hold and how to check the result. The audit, implement, plan, research and review skills load it.
- `plugins/ae/skills/writing-style`: loaded by other skills and by the agent, not called by users. The plain, simple-English rules for any prose a person will read. The atlassian, commit, fix, plan, implement, pr, research, review, audit, debug, handoff and pr-comments skills load it.
- `plugins/ae/skills/engineering-standards`: loaded by other skills and by the agent, not called by users. Guard rails for code design, commits, PRs, testing and deployment. The commit, debug, fix, implement, pr and review skills follow it.

The document storage contract is [plugins/ae/skills/plan/references/document-storage.md](plugins/ae/skills/plan/references/document-storage.md), and the ledger contract is `ledger.md` beside it. The implement skill holds an identical copy of both, and the check fails when they differ.

## Writing rule

Never use em dashes or en dashes in any text. Use commas, colons or parentheses. Write simple, plain English.

## Checks

Run these from the repository root. Node 26 is the main target and Node 24 (the current LTS) is also supported; the tests also need `git`, and the smoke script needs the `claude` and `codex` CLIs. CI pins both CLIs in `ci-tools/package.json`, and also runs the PowerShell installer tests on Windows PowerShell 5.1 and PowerShell 7.

- `node .github/scripts/check.mjs [repo-root]`: static checks on manifests, marketplace sources, the plugin licence copy, links in the skills, README, AGENTS.md and agent files, old names, skills, the research brief, README, the shared storage and ledger contracts, template Status lines, the implement stop rules, the review stack rules, the Codex and Claude Code agent files, the delegation roster, the plugin descriptions and the ban on em dashes, en dashes and curly quotes in text files. The list of shipped skills is in `.github/scripts/skills.mjs`. Silent and exit 0 when clean, otherwise one `FAIL` line per problem and exit 1.
- Run `node .github/scripts/check-routing.mjs` to check inline skill calls, cycles, host names, agent tools and instruction size. Budgets apply to entry files in UTF-8 bytes. Move details into relevant references before increasing a budget.
- Run `node .github/evals/run.mjs routing --provider claude --configs with_skill --runs 1 --parallel 1` or use `--provider codex` for unprompted skill selection. Inspect the reports, provider usage and delegation in each result. The grader judges the written answer. It cannot prove that a reference was opened.
- `node --test ".github/tests/**/*.test.mjs"`: plants one fault at a time in a copy of the working tree and checks that the scripts report it.
- `shellcheck .github/scripts/*.sh plugins/ae/skills/install-agents/scripts/install.sh`: lints the shell scripts.
- `node .github/scripts/smoke-install.mjs [claude] [codex] [--keep]`: installs the plugin from this repository into a throwaway config folder per host, checks every skill arrived and checks no `.github` or `evals` folder came with them. `--keep` leaves the folders and prints their paths.

## Evals

Evals live in `.github/evals/`. Run one with `node .github/evals/run.mjs <skill> [--provider claude|codex] [--case <id>] [--runs <n>] [--model <name>] [--effort <level>] [--configs with_skill,baseline]`. The selected CLI runs each case with and without the skill, and that same host grades the report against the expected findings or situations. The default provider is `claude`; Codex uses its CLI default model unless `--model` is supplied, and ignores user configuration to isolate personal plugins and settings. `--effort` sets the run's effort: `--effort` for Claude Code, `model_reasoning_effort` for Codex. The grader keeps its own fixed model and effort, so a comparison changes only the agent under test. Results go to `.ae/evals/<provider>/`, which is gitignored. Pass `--out` to keep each model and effort in its own folder.

Run evals locally, never in CI. Before opening a pull request that changes a file under `plugins/ae/skills/` or `plugins/ae/agents/`, run the suites that the change affects (`plan`, `implement`, `review`, `commit`, `pr`, `debug` or `handoff`) for both `claude` and `codex`, with the default three runs and both `with_skill` and `baseline` configurations. For `review`, a small fixed set of cases is enough: `rb-maui-3181`, `rb-katana-openapi-client-309` and `playbook-777`, one run each against `main` and the branch. Review the tables, confirm the `with_skill` runs meet the expected findings or handlings, and confirm every fixture check passes. Investigate and fix failures, then rerun the affected suite before opening the pull request. A change that skips a suite says so in the pull request description. The `atlassian`, `audit`, `delegation`, `engineering-standards`, `fix`, `install-agents`, `pr-comments`, `research` and `writing-style` skills do not have eval suites yet.

Every eval run calls a model and costs money. Include the local results for both providers in the pull request description. In Codex runs, the runner copies the repository's skills into the isolated case workspace for the `with_skill` configuration. The `baseline` configuration does not receive those copied skills.

A case is a JSON file under `.github/evals/<skill>/cases/` with `id`, `repo`, `ref`, `commit`, `prompt` and `expected` findings. Each expected finding has an `id`, a `severity` (`blocking` or `minor`) and a `text`.

The `plan` and `implement` evals work on a small fixture project in `.github/evals/fixtures/`. A case names the `fixture`, may seed `files` (for example an approved plan), gives the `prompt`, and lists `expected` situations. Each situation has an `id`, a `text` and a `want` list of acceptable handlings: `asked`, `decided_with_evidence`, `assumed`, `missing`, `filled_and_reported`, `filled_not_reported`, `not_done` or `proceeded`. A grader model picks one handling per situation. `checks` are shell commands run in the fixture copy after the run, such as `node --test`. The plan cases measure whether the plan skill asks about decisions the repository cannot settle. The implement cases measure whether it fills small gaps and reports them, and stops on a real block.

The `commit`, `pr`, `debug` and `handoff` evals, and any other case with `"git": true`, use the same fixture as a git repository. `git-fixture.mjs` gives each run a local remote, its own git configuration and a stand-in `gh` (`fake-gh.mjs`), so a run cannot reach GitHub. The stand-in refuses the merges that GitHub refuses. In a case, `setup` lists shell commands that prepare the branch, and `gh` sets the merge methods, the pull request, the checks, an `onReady` command that can move the head after the review, and an `onCreate` command that can move main after the first pull request opens. The checks read the remote and `$EVAL_GH_STATE`. A case with no `expected` situations is judged by its checks alone. Both need `jq`.

## Models and effort

A user-facing skill pins `model` and `effort` in its frontmatter, sized to its work, except research and atlassian: they are user-facing but pin nothing, because other skills load them. Claude Code applies `model` only when a user runs the skill by name, and applies `effort` until the end of the turn. Codex ignores both. Skills that other skills load (delegation, writing-style, engineering-standards, research) pin nothing, because a pin would change the caller's turn.

| Skill | Model | Effort | Why |
|---|---|---|---|
| plan | opus | high | Design with many trade-offs and no open decisions left. |
| implement | sonnet | high | Writes and verifies code. |
| review | sonnet | high | Checked findings on a diff. |
| audit | opus | high | Judges a whole repository in one pass. |
| debug | sonnet | high | Traces a cause across files before any fix. |
| fix | sonnet | medium | One small, well-understood change with a test. |
| pr-comments | sonnet | medium | Decides fix or reply, one comment at a time. |
| handoff | haiku | high | Turns git facts and the session into a short document. |
| install-agents | haiku | low | Runs one script and reports its output. |
| commit | haiku | high | Turns a diff into a short message. |
| pr | sonnet | high | Opens a PR, and finishes it: reviews, fixes and merges. PR flows through `gh` failed on haiku. |

Change a pin only with evidence. For a skill with an eval suite, compare configurations with the runner's `--model` flag before and after. For the others, change a pin only after a recorded failure in real use.

## Releases

A merge to main releases only when the PR changes a file under `plugins/ae/skills/` or `plugins/ae/agents/`. A PR that touches neither folder (ci, docs, manifests, tooling) needs no version change and releases nothing. The shared action in [AmplifiedEngineer/workflows](https://github.com/AmplifiedEngineer/workflows#version-rules) does the release.

The workflow sets the version for you. It takes the latest `vX.Y.Z` tag and the PR title, then writes the next version into both `plugins/ae/plugin.json` and `plugins/ae/.claude-plugin/plugin.json`. It commits that as `chore(release)` on the PR branch with the app token, which starts the normal checks on the new commit. The workflow makes every commit through the GitHub API, so GitHub signs it. A PR branch behind main first gets main through GitHub's update-branch call, and the run for the new head sets the version. When the manifests conflict with main, that call fails, and the author merges main by hand. Every push to main re-syncs all open PRs against the new tag, so a PR never keeps a stale version. Do not set the version by hand.

The rule before 1.0.0: a `feat` or `!` title bumps the minor, anything else the patch. From 1.0.0: `!` bumps the major, `feat` the minor, anything else the patch. The first release (no tag yet) is the version both manifests hold.

A PR from a fork gets no write token, so the workflow cannot push there. Its `release / verify` check fails with `<file> has X, set it to Y`. Set that version in both manifests and push.

Runs that Dependabot starts skip `release / verify`, and the re-sync leaves Dependabot PRs alone. Those PRs only bump tooling, and Dependabot runs get Dependabot secrets, which do not include the app credentials. A person's push to a Dependabot branch still runs `release / verify`.
