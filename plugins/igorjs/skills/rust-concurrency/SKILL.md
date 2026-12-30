---
name: rust-concurrency
description: Design, debug or review Rust task lifecycles, concurrent state, synchronisation, cancellation and backpressure when correctness depends on scheduling or interleaving.
---

# Rust Concurrency

## Workflow

1. Map tasks, shared state, ownership, synchronization, and lifecycle boundaries before changing code.
2. Identify the runtime and its constraints, including task scheduling, blocking operations, shutdown, and cancellation behavior.
3. State the invariants that synchronization must protect. Select the simplest mechanism that preserves them: ownership transfer, channels, atomics, or locks.
4. Check lock scope and ordering, await points, backpressure, boundedness, fairness, and failure propagation.
5. Make task completion, cancellation, and resource cleanup explicit. Avoid detached work unless its lifetime is intentional and observable.
6. Review for deadlocks, races, lost notifications, starvation, unbounded queues, and blocking work on executor threads.

## Rust Guidance

- Consider immutable static storage first for fixed data shared across tasks. Keep mutable scratch buffers local where practical and account for their size across concurrent tasks. A `'static` task bound can be satisfied by owned data without global storage.

- Prefer scoped borrows or moving a concrete value into its owning task. Share a concrete handle when the runtime or library already provides one. Avoid wrapping an internally shared handle in another `Arc` without a separate ownership need.
- When threads require shared ownership, prefer `Arc<Concrete>` over `Arc<dyn Trait>` unless runtime dispatch is also necessary. A task lifetime bound alone does not require `Arc<dyn Trait>` or a generic task API. Justify runtime polymorphism independently.
- Use atomics only with a documented memory-ordering argument and a clear invariant.
- Release blocking guards before `.await`. If state can change during suspension, revalidate it before committing the result.
- Do not assume `Send` or `Sync` bounds prove logical thread safety.
- Test concurrency-sensitive behavior deterministically where possible; use stress or model checking only when appropriate to the project.

## Exercise an interleaving

- Trace a work item from admission to completion. At each suspension or channel handoff, determine who owns the item and what dropping the future does to progress, permits and external effects.
- For shutdown, trace a full queue with a blocked producer. Identify what wakes each waiter, which sender clones keep receivers open, and who drains or discards work and joins tasks.
- Use barriers, controlled channels or a paused runtime clock to force the critical ordering. Assert observable completion and resource release. Use a timeout only to bound a hung test.

## Report

Describe the concurrency model, invariants, lifecycle behavior, verification, and any remaining liveness or scheduling assumptions.
