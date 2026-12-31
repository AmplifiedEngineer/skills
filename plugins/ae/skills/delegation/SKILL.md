---
name: delegation
description: "Load this before you start a subagent, and when one returns or goes quiet. Says when to delegate, which ae agent to pick, what the brief must hold, and how to check the result. Other skills load it; users do not call it."
user-invocable: false
---

# Delegation

A subagent starts with only the brief you write, and its final message is all you get back. Write the brief to stand alone, and check what returns.

When the skill you are running gives a more specific step, follow that step.

## When to delegate

- Delegate work that splits into independent parts, needs a fresh reader, or would fill your context with files you do not need later.
- Do small work yourself. A brief that takes longer to write than the work is a loss.
- Keep decisions with yourself: scope, design, the verdict, and every question to the user.
- If you are a subagent, do your own task. Do not start more.

## Scope a distributed review

Before drafting briefs about queue retries, durable events or remote effects, consult `ae:distributed-systems` in Claude Code or `$ae:distributed-systems` in Codex, even for a proposed split. Identify the point where a remote effect may have succeeded without a local record. Give the reliability reviewer that failure sequence and the evidence to check. Keep unrelated access checks with the security reviewer. Reuse the guide if already loaded.

## Pick the agent

| Agent | Use it for | Can change files |
|---|---|---|
| `ae:explorer` | One question about the code, answered with citations | No |
| `ae:reviewer` | One review lens, one group of audit dimensions, or a whole diff | No, by instruction only |
| `ae:cheap-checker` | One narrow check on a diff | No |
| `ae:review-triage` | Which review lenses a diff needs | No |
| `ae:critic` | The case against an idea, plan or decision | No |
| `ae:fact-checker` | Whether the claims in a document match the repository | No |
| `ae:test-reviewer` | Whether a test plan or test file is good enough | No |
| `ae:writer` | One text, from facts you supply | No |
| `ae:auditor` | A whole-repository audit in its own context. It returns the full report, and you save it as the audit skill says | No, by instruction only |
| `ae:builder` | One scoped step of an approved plan | Yes |

In Codex every "No" is by instruction only, so check the working tree after an agent returns.

In Claude Code each agent sets its own model and effort. In Codex it sets only the effort. Do not override what the agent sets unless the user asks. Where no model is set, as in Codex or for a general subagent, pick a cheaper one for simple reading when the host offers it.

- **Claude Code:** pass the name as the agent type, with the `ae:` prefix. Always pass a type.
- **Codex:** ask for the agent by the same name. The install-agents skill puts the agents there.
- **Agent not available, or the start fails with an unknown type:** this is normal when a skill was copied in by hand. Start a general subagent. Put its job in the brief, and for every job except the builder's, say: read only, do not edit, install or post anything.
- **A general subagent standing in for the builder:** its brief also says to load the engineering-standards skill, not to commit or push, to touch only the named files, and to reply with DONE, DONE_WITH_CONCERNS, BLOCKED or NEEDS_CONTEXT.
- **No subagents at all:** do the work yourself, one part at a time, and say so in your report.

## Write the brief

- **Goal:** one sentence, the question or the change.
- **Inputs:** absolute paths, the commit, the command that prints the diff. Paste only short text.
- **Limits:** what is out of scope, which files it may change, and that it must not commit unless you say so.
- **Checks:** for a builder, the done-when criteria and the exact verify command.
- **Return:** the shape you want. Most agents stop at 300 words. `ae:reviewer` writes more when you ask for the full output. `ae:auditor` always returns its full report. For the others, ask a narrower question or split it.

Leave out secrets, and leave out your own conclusion when you want an independent one.

## Execution

When actually starting agents or checking their results, read [execution and verification](references/execution.md). For a proposed split alone, stop after the briefs. Assign each shared build to one owner and keep dependent work in order.
