# Pull request

Open a small, readable draft pull request for the current branch, and finish it on request: review, fix, mark ready and merge. Plain git and gh.

Install this directory as pr under .claude/skills/, .agents/skills/, or ~/.agents/skills/. Read SKILL.md first and load only the template a step names.

The skill needs git and the GitHub CLI (gh). It opens the pull request as a draft. It merges only when you ask, only after a review of the current head, and never uses `--admin`, `--delete-branch` or a force-push. To commit first, use the commit skill.
