---
name: defect-investigation
description: Investigate software defects, regressions, crashes or flaky tests and establish a supported root cause. Implement and verify a repair when the request includes fixing the defect.
---

# Defect Investigation

## Workflow

1. Capture the observed behavior, expected behavior, affected versions or environments, and a minimal reproduction if available.
2. Inspect recent changes and trace the failing path through relevant code, configuration, data, and dependencies.
3. Form hypotheses that explain the evidence. Check them with targeted inspection or a minimal experiment; do not jump to the first plausible cause.
4. Identify the root cause and the condition that triggers it. Separate cause from symptoms and contributing factors.
5. For a requested fix, add a regression check and run it before changing production code. Confirm it fails for the expected reason. If reproduction is unavailable, explain the evidence and limits of alternative verification.
6. Apply the smallest supported fix at the causal boundary. Rerun the same check, a neighbouring valid case and the affected suite. Preserve behaviour outside the defect.
7. Inspect the final diff and consider adjacent failure cases introduced by the fix.

## Separate hypotheses from evidence

- Find the first point where observed state diverges from the contract. Choose a check whose outcome differs between plausible explanations. Compare a known-good case under the same conditions where available.
- For intermittent failures, capture the seed, ordering or clock transitions. Use a controlled schedule, fixed fixture or injected clock to replay the trigger when practical.
- For diagnosis alone, report the cause and supporting evidence or the next discriminating experiment. Leave the implementation unchanged.

## Investigation Rules

- Do not mask failures with broad catches, retries, defaults, or suppressed errors without proving that behavior is correct.
- Prefer deterministic reproductions over repeated blind retries.
- For intermittent defects, capture timing, state, concurrency, and environmental conditions.
- If evidence is incomplete, state the leading explanation and what remains unverified.

## Report

Summarize the symptom, root cause, fix, verification, and any remaining uncertainty.
