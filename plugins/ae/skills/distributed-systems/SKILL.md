---
name: distributed-systems
description: Design, implement or review cross-service and durable workflows where retries, ordering, replication, consistency or crash recovery affect observable results.
---

# Distributed Systems

## Workflow

1. Draw the request or event path across processes and storage. Identify ownership of state and each network or durable boundary.
2. Define the required consistency, ordering, durability, latency, and availability guarantees from the product behavior.
3. Enumerate partial failures: timeout with unknown outcome, duplicate delivery, reordering, process restart, partition, and dependency degradation.
4. Define idempotency keys, deduplication scope and retention, retry policy, deadlines, and replay behavior explicitly.
5. Check transaction boundaries, outbox or inbox needs, concurrent updates, schema evolution, and recovery after interrupted work.
6. Bound queues, retries, fan-out and resource consumption. Check that operational signals distinguish attempts, acceptance, completion and failure without exposing payloads.
7. Verify the design against concrete failure sequences, not only the happy path.

## Design Guidance

- Do not describe a workflow as exactly-once unless the mechanism and scope justify that guarantee; usually design for at-least-once delivery with idempotent effects.
- Make timeouts and retries respect an overall deadline and avoid retry amplification.
- State the consistency model and stale-read behavior where users can observe them.
- Treat clocks, leases, and leader ownership as assumptions that need explicit bounds and recovery behavior.
- Prefer simple protocols and operationally visible recovery over hidden background magic.

## Trace a failure across a commit

- Simulate interruption before commit, after commit but before acknowledgement, and after an external effect but before recording success. For each case, identify durable evidence, the next actor and the outcome on replay.
- For deduplication, test concurrent requests with the same key, conflicting payloads and replay after expiry. Scope keys to the correct principal and operation. Commit local effects and deduplication state atomically where possible.
- A local transaction cannot settle an unknown remote result. Check provider idempotency or reconciliation before retrying. Bound transient retries with backoff, jitter and a shared deadline.
- Exercise restart and duplicate delivery with controlled faults in isolation. Assert final durable state and the number of externally visible effects.

## Report

Document guarantees, failure handling, assumptions, operational signals, and unresolved tradeoffs.
