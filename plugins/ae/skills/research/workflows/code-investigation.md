# Code Investigation

Answer a question about how code works: "how does X work", "what calls Y", "where does Z come from" or "what depends on this". Use the debug skill when something is broken and the question is why.

1. Restate the question in one sentence. If it could mean two different investigations, ask which one before you search. When another skill called you, or you cannot ask, take the most likely reading and say so in the answer.
2. Find the starting points. Use the host's code search, code index or symbol lookup first when it has one, then plain text search. Search for other spellings and generated or dynamic names too, because a text search for one name misses them.
3. Follow the code from the starting point to the end of the question: callers, callees, configuration and registration. Open each file on the way. Read the implementation of every function the answer depends on.
4. With three or more independent areas, load the delegation skill (`ae:delegation` in Claude Code when installed as a plugin, `delegation` when copied in by hand, `$delegation` in Codex) and start one `ae:explorer` per area in the same turn. Open the lines that the answer depends on yourself.
5. Keep a list of the explanations you considered. Look for evidence against the one you prefer, and mark each one confirmed, ruled out or open.
6. Stop when the question is answered. Follow a side path only when it can change the answer.
7. Before you answer, read [evidence and authority](../references/evidence-and-authority.md) and check every citation in your draft, documentation included. Confirm that you opened the file and that the cited lines hold the code you quote. Fix the line number or drop the claim.

Return the answer in this order. Leave out a part that has nothing to report, except **Not checked**.

- **Answer**: two to five sentences. When the thing asked about does not exist, say that first and correct the question.
- **Evidence**: one claim per item, in the order the code runs, each with its label, `file:line` and the one to five lines of code that prove it, copied exactly. A line number without the code is not enough. Shape:

  ````markdown
  1. <claim> (verified) `src/poller.rs:62`
     ```rust
     <exact lines>
     ```
  ````

- **Explanations**: those ruled out or still open, with the reason. Only when there was more than one.
- **Not checked**: what you could not confirm or did not look at, and what would settle it, such as running a test.

When two sources conflict and the conflict changes the answer, report both and what would settle it. Do not pick one silently.

Read only. Do not edit, install, build or run the project.
