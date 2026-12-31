# Architecture criteria

Trace a read and a write. Identify the owner of each invariant, where access is checked and which components must change together. Compare the current design and proposed changes against the same requirements.

Trace a slow dependency through deadlines, resource limits, isolation, detection and recovery. During migrations check partial backfills, mixed readers and writers, rollback after new writes and the first irreversible step. For each blocker give the requirement, failure sequence and evidence that would settle it.

For a queue retry, an unknown remote outcome or a durable workflow, consult `ae:distributed-systems` or `$ae:distributed-systems` before issuing a verdict or drafting briefs. Identify what can be replayed safely and which external effects need reconciliation. Use this evidence in the reliability brief.
