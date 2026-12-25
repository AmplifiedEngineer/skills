# Repo Survey

Learn how a repository works and return short, cited facts. Use it when someone starts on an unfamiliar repository or wants its conventions, history and decisions in one place.

This mode returns facts and stores nothing. The caller decides what to keep and where.

1. Confirm the repository and the question. With no narrower question, survey the whole repository.
2. Check which sources you can reach: git, `gh`, the issue tracker and the documentation system. For Jira and Confluence, use the atlassian skill: `ae:atlassian` in Claude Code when installed as a plugin, `atlassian` when copied in by hand, `$atlassian` in Codex.
3. Read the history. Look at commit messages, the files that change most, tags and branch names. Check for a shallow clone with `git rev-parse --is-shallow-repository`, because its history is cut.
4. Read up to 200 recent pull requests, unless the user sets another limit: titles, labels and bodies first (`gh pr list --state all --limit 200 --json number,title,state,labels,body`), then the discussion of the few that record a decision.
5. Read the code by area: entry points, modules, build and test setup, CI, deployment, scripts and data models. With three or more independent areas, load the delegation skill (`ae:delegation`, `delegation` or `$delegation`, named the same way) and start one `ae:explorer` per area in the same turn. Explorers cannot run commands, so run `git` and `gh` yourself.
6. Write one fact per idea. Keep a fact when it would change how someone works in the repository. Drop what a quick look at the README or the file tree already shows.
7. Open the source of every fact before you keep it. Cite only what you opened, with `file:line` for a file and the exact words for a quote. Label a fact inferred when the sources suggest it but do not state it. When the documentation and the code disagree, report both.
8. Read [the repo facts template](../templates/repo-facts.md) and return the survey in that shape: every fact with its fact, why it matters, source and status. Return it in the chat. Write a file only when the user or the calling skill names a path.

Suggested topics: architecture, conventions, decisions, setup, testing, operations, data and glossary. Use the ones that fit and leave out the rest.

Read only. Do not install, build or run the project. Never copy a secret, a token or private personal data into a fact, even when a config file or a CI log shows it. Name every source you skipped and every limit that cut the data.
