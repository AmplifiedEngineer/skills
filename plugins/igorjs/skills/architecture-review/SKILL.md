---
name: architecture-review
description: Evaluate software designs and structural changes for component boundaries, dependency direction, compatibility, deployment and operational risk. Use for architectural decisions and design reviews.
---

# Architecture Review

## Workflow

1. Establish the system boundary, user-visible requirements, constraints, and what is in or out of scope.
2. Inspect the existing architecture and dependency directions before judging a proposal. Trace representative flows through modules and infrastructure.
3. Identify components, ownership of domain state, persistence, external dependencies, and synchronization boundaries.
4. Evaluate the design against correctness, security, reliability, maintainability, performance, and operational needs in that order.
5. Walk through failure modes, deployment and migration, observability, recovery, and likely future changes.
6. Compare alternatives only when they address a concrete risk or requirement. Avoid adding abstraction or infrastructure without a demonstrated need.
7. Present actionable findings tied to evidence and impact; distinguish blockers from tradeoffs and open questions.

## Evaluate the decision

- Trace a representative write and read. Identify the authority for each invariant, where access is authorised and which components must change together. Compare the proposed flow with the existing one.
- For migrations, walk through old and new readers and writers coexisting. Check behaviour after a partial backfill and after rolling back code that has written the new format. Identify the first irreversible step.
- Tie each blocker to a requirement, a failure sequence and a way to verify the correction. When choosing between options, apply the same constraints to each, including keeping the existing design.
- Trace a degraded dependency through timeout, resource limits and failure isolation. Identify how operators would detect and recover from the failure.

## Output

Lead with high-impact findings and evidence. Then summarize strengths, tradeoffs, assumptions, and the smallest useful next steps. Cite repository locations when reviewing implementation.
