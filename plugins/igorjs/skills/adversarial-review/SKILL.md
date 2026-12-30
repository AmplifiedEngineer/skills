---
name: adversarial-review
description: Challenge claimed guarantees in a design or code change through defensive review of trust boundaries, failure paths and counterexamples. Use for adversarial review and assumption testing.
---

# Adversarial Review

## Method

1. Establish the reviewed scope, intended behavior, trust boundaries, and attacker or failure capabilities.
2. Inspect the actual implementation and call paths. Verify assumptions against code, configuration, and tests.
3. Try to falsify the intended guarantees with concrete inputs, state transitions, races, retries, malformed data, and resource exhaustion.
4. Follow authorization and data flow end to end, including parsing, validation, persistence, logging, and response construction.
5. Check for injection, confused-deputy behavior, privilege gaps, information leaks, unsafe resource growth, and failure modes that expose inconsistent state.
6. Report reproducible findings first. Include a triggering scenario, impact, and the smallest practical mitigation.

## Check a counterexample

- State the guarantee, preconditions and expected outcome. Trace one plausible deviation through the actual guards, including middleware, storage constraints and error handlers. For a proposal, mark assumptions that depend on implementation.
- Look for evidence that disproves the concern. If a guard blocks the scenario, drop the finding or narrow it to a supported residual risk.
- For a diff, distinguish introduced regressions from existing risks. Prefer isolated regression tests with synthetic fixtures. Report which observations came from inspection and which were reproduced.

## Review Rules

- Prioritize realistic impact and reachable paths; do not inflate speculative concerns.
- Distinguish a proven vulnerability from a hardening suggestion or an assumption requiring confirmation.
- Avoid reporting style preferences as defects.
- Do not execute destructive or externally impactful proof-of-concept actions.
- If no findings are identified, state the scope and limitations of the review.

## Output

Use severity-ordered findings with file and line references where available, followed by assumptions, gaps, and verification performed.
