# Research

Gather and organize project information from repositories and configured engineering systems, or prepare an explicitly requested synchronization.

Call it directly: `/ae:research` in Claude Code, `$research` in Codex. The plan and implement skills also call it when they need information. It answers first, then lists its sources with links and dates.

Ask it to "learn this repo" for a survey: short, cited facts about how the repository works. It stores nothing. It writes a file only when you name a path.

Ask "how does X work" or "what calls Y" for a code investigation: an answer with `file:line` evidence, and what it did not check.

Install this directory as research under .claude/skills/, .agents/skills/, or ~/.agents/skills/. Read SKILL.md first and load only relevant workflows and references.

The optional hints file is described in references/hints-file.md.

Example provider values do not configure credentials or grant access. The skill discovers integrations at runtime.
