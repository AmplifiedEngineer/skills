---
name: performance-benchmark
description: Design, run or interpret reproducible benchmarks across languages. Use for benchmark harnesses, baseline comparisons, regression thresholds and measurement uncertainty.
---

# Performance Benchmark

## Workflow

1. Define the question, metric, representative workload, comparison, and acceptance criterion before benchmarking.
2. Inspect existing harnesses and follow the repository's benchmark conventions and toolchain.
3. Record environment details that affect results: hardware, OS, compiler/runtime, build mode, flags, features, data size, and concurrency.
4. Ensure the benchmark measures the intended work, uses representative inputs, avoids dead-code elimination, and separates setup from timed work where appropriate.
5. Warm up when relevant, run enough samples to assess variance, and compare under the same conditions. Avoid concurrent load unless it is part of the workload.
6. Check correctness separately so a faster result cannot hide changed behavior.
7. Preserve raw results and describe methodology, outliers, and limitations.

## Control the comparison

- Record both revisions and the exact invocation. Reset mutable fixtures between samples. Separate cold starts from steady state and alternate baseline and candidate runs when drift is plausible.
- Define the timed interval and count completed work. For async workloads await completion, record offered load, errors and timeouts, and state whether queueing is included. A rising failure rate can make successful requests appear faster.
- Compare like statistics. Report absolute values and units alongside relative change. Avoid averaging percentiles across runs. Use raw samples or compatible merged histograms for an aggregate percentile.
- If no threshold was supplied, report the measured difference and uncertainty without inventing a pass criterion.

## Interpretation

- Report units, sample count, summary statistic, and spread where available.
- Treat small differences within noise as inconclusive.
- Explain whether the result measures a micro-operation or an end-to-end workload.
- Do not generalize one benchmark to unmeasured workloads.
- Never fabricate numbers or claim a result was produced by an unrun command.

## Output

State the question, environment, workload, results, interpretation, and reproducible command or harness location.
