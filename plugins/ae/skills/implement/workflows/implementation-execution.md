# Implementation Execution

1. Read applicable repository instructions and identify the working tree state.
2. Read the approved document, its requirements, decisions and acceptance criteria.
   Take the path from the user and run only documents whose Status is approved.
   If the Status is not approved or the line is missing, stop and ask.
   Storage rules are in [document-storage](../references/document-storage.md).
3. Inspect relevant implementation, tests and neighbouring conventions.
4. Map requirements to components and note the gaps the plan leaves open.
5. Fill each code-level gap from the repository conventions and the plan's intent, and note it for the report.
   If you are blocked (see the implement skill), stop and return the question to the plan skill.
   Do not stop for a gap you can fill.
6. Plan small increments that preserve a coherent, reviewable diff. Settle the delivery shape (see Delivery below).
7. Implement one Segment at a time while preserving compatibility and consistent failure handling.
8. Review the diff of each Segment for scope, security, correctness, omissions and accidental changes.
9. Apply the verification workflow to each Segment and report remaining risks.
10. When the acceptance criteria of every Segment pass, set the document Status to `done`.
    Make this change in the commit or PR that completes the last Segment.

Do not overwrite unrelated user work or expand into speculative refactoring. Never fill a gap in a way that silently changes interfaces, data or user-visible behaviour: that is a block.

## Delivery

Deliver the plan as small pull requests, one per Segment, not as one large change. Load the commit and pr skills (`ae:commit` and `ae:pr` in Claude Code when installed as a plugin, `commit` and `pr` when copied in by hand, `$commit` and `$pr` in Codex) and the engineering-standards skill.

1. **Resolve the Segments.** Use the plan's Segments table. When the plan has none, group the increments yourself: one concern per Segment, as small as possible, self-contained by area or feature, tests not counted. List the groups in the report as a gap filled. Check that no Segment depends on a later one, and reorder when one does.
2. **Pick the topology.** Do not ask. Choose by this rule and report the choice.
   - Independent: each Segment branches from the default branch and its PR targets the default branch. Use it when the Segments do not depend on each other.
   - Stacked: each Segment branches from the one before it and its PR targets that branch. Use it when a Segment needs the code of the one before.
   - Single: one branch and one PR. Use it for a plan with one Segment.
3. **Work one Segment at a time, in order.**
   - Never commit on the default branch. Create the branch before the first change: `<type>/<segment-slug>`.
   - Make one small commit per increment with the commit skill.
   - Run the verification workflow on the Segment before you open its PR. Fix failures first.
   - Open the draft PR with the pr skill. Its title and body describe that Segment only.
   - Start the next Segment only after this one verifies.
4. **Never rewrite earlier Segments.** Do not rebase, amend or force-push a branch that already has a PR. When a later Segment needs a fix in an earlier one, commit the fix on the earlier branch and tell the user the later branches need a merge of it.
5. **Stop at a block.** A block in one Segment stops that Segment and every Segment that depends on it. Keep working on independent ones.
6. **Finish only on request.** Do not review, merge or promote the PRs. The pr skill does that when the user asks.

Record each Segment's branch, base and PR URL in the execution plan and in the report.
