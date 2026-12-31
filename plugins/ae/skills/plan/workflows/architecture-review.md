# Architecture Review

## Purpose
Evaluate an architecture, design or implementation.

## Required references
- `../references/principles.md`
- `../references/evidence.md`
- `../references/quality-attributes.md`
- `../references/security-review.md`

## Procedure
1. Establish system boundaries, user requirements, constraints and review scope.
2. Inspect existing architecture, dependencies, documentation and implementation evidence before judging the proposal.
3. Trace representative read and write flows. Identify component responsibilities, state ownership, persistence and synchronization boundaries.
4. Assess coupling, cohesion and dependency direction. Compare alternatives only when they address a concrete risk or requirement.
5. Walk through failures, degraded dependencies, rollout, migration, rollback, observability and recovery. For migrations, check old and new readers and writers during partial rollout and rollback.
6. Assess correctness, security and data protection, reliability, maintainability, performance and operational needs in that order.
7. Identify deviations from requirements and decisions. Tie each blocker to a failure sequence and a way to verify the correction.
8. Evaluate consequences and prioritise findings. Separate blockers, tradeoffs, assumptions and open questions.
9. Provide actionable recommendations and the smallest useful next steps.

## Output
- Review scope
- Architecture summary
- Strengths
- Findings with evidence
- Severity and confidence
- Recommendations
- Unresolved concerns

Do not report subjective preferences as architectural defects.
