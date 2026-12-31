---
name: rust-performance
description: Profile Rust workloads, locate CPU or memory costs and optimise measured hot paths. Use performance-benchmark when the main deliverable is a benchmark or quantitative comparison.
---

# Rust Performance

## Workflow

1. Establish the workload, target platform, build profile, and performance goal. Identify relevant correctness and resource constraints.
2. Trace the hot path through the code and its callers. Look for existing measurements, benchmarks, and production telemetry.
3. Measure a baseline under representative conditions before changing code. Prefer repeatable benchmarks and profiles over intuition.
4. Use profiles and measurements to locate cost: CPU, allocation, memory traffic, lock contention, I/O, or scheduling.
5. When optimisation is requested, make one focused change at a time. Preserve semantics and explain memory or concurrency tradeoffs.
6. Re-run the same workload and compare results, including variance and environment. Check for regressions in other relevant workloads.

## Rust Guidance

- When addressing allocation costs, consider immutable static data first for reusable program-lifetime tables and fixed-size inline storage for small bounded scratch space. Measure allocation counts alongside binary size, stack usage or future size as relevant.

- Prefer algorithmic improvements before low-level tuning.
- When investigating `Arc<dyn Trait>`, measure reference-count traffic separately from virtual calls. Try a concrete type or borrow where ownership permits. Avoid generic rewrites without a real need for polymorphism. Check code size if monomorphisation expands a hot path.
- Avoid speculative inlining, unsafe code, custom allocators, or data-layout complexity without evidence.
- Evaluate allocation reuse, data representation, iterator and collection behavior, and avoidable copies in measured hot paths.
- Distinguish debug from release behavior; record compiler, target, features, and relevant flags.
- Keep benchmark code out of production paths and ensure benchmark inputs resist dead-code elimination.

## Choose evidence for the symptom

- For high wall time with little CPU use, trace waits, queue time and I/O. Separate executor delay from time spent executing the task.
- For memory growth, distinguish allocation rate, peak live bytes and resident memory. Check retained capacity after a large input followed by small ones before recommending buffer reuse.
- Confirm the candidate preserves outputs and error behaviour. Time comparable optimised builds outside the profiler. If the workload cannot run, label proposed causes as hypotheses and specify the measurement that would distinguish them.

## Report

State the baseline and changed measurements with workload and environment, explain the observed bottleneck and change, and include uncertainty or limitations. Do not invent performance numbers.
