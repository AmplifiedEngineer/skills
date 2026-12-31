---
name: rust-unsafe-review
description: Audit Rust soundness at unsafe blocks, unsafe traits, raw pointer operations, FFI boundaries and safe wrappers that rely on memory or thread safety invariants.
---

# Rust Unsafe Review

## Review Method

1. Locate every unsafe block, unsafe function, unsafe trait implementation, FFI boundary, and raw pointer operation in scope.
2. For each block, identify the exact unsafe operation and write down the preconditions required for it to be valid.
3. Trace how callers establish and preserve those preconditions, including aliasing, initialization, alignment, bounds, lifetimes, thread safety, and provenance.
4. Check panic, unwind, drop, and partial-initialization paths. Verify that resources are released exactly once and no invalid reference can escape.
5. Check FFI representations, ownership transfer, nullability, callback lifetime, and ABI assumptions against the foreign contract.
6. Assess whether safe callers can trigger undefined behavior. Treat soundness as a public API property, not just a local block property.
7. Recommend safe alternatives when they preserve required behavior without disproportionate cost.

## Test the safety argument

- Consider safe immutable static storage first for fixed program-lifetime data. Flag lifetime extension or use of `static mut` solely to avoid allocation. For mutable shared storage, verify exclusive access, synchronisation and reentrancy across all callers.

- Pair each obligation with the exact check, type guarantee or caller contract that establishes it. Verify `SAFETY` comments against the code and public unsafe contracts against their `# Safety` docs.
- For raw slices, check zero-length cases, alignment, single-allocation bounds, byte-size overflow, initialisation and aliasing for the entire borrow. Trace moves, reallocation and drop that could invalidate stored pointers.
- If a safety argument depends on a particular implementation or layout, check that the API enforces it. Prefer a concrete type when arbitrary type parameters would introduce unsupported cases. For shared trait objects, verify the required thread-safety bounds independently of reference counting.
- For unsafe trait implementations, check generic bounds against every operation safe consumers can perform. For callbacks, check concurrent invocation and teardown while calls are in flight.
- Use focused Miri or sanitizer runs where supported. Record unexercised paths, especially foreign code. Passing runs cannot prove soundness.

## Findings

- Lead with concrete safety defects, ordered by severity, and cite file and line locations.
- Explain the violated invariant and reachable call path. Distinguish safe misuse of a wrapper from an unsafe caller violating its documented obligations.
- Separate confirmed unsoundness from assumptions that need evidence.
- Do not claim absence of undefined behavior from a superficial scan.
- Report only tools actually run.

## Output

Provide findings first, then unresolved assumptions and verification performed. If no defect is found, state the reviewed scope and limits.
