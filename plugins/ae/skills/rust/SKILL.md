---
name: rust
description: Implement, refactor or review Rust features, errors and public APIs in Cargo projects. Use for ownership design, concrete types, trait boundaries, feature compatibility and package verification. Also covers async tasks, locks, unsafe Rust, FFI, profiling and allocation costs.
---

# Rust Engineering

Follow the project edition, MSRV, features, dependencies and API contracts. Inspect relevant callers and tests. Stay within the assigned scope. Reviewers cite reachable failures and use existing evidence.

## Common decisions

- Borrow for scoped access. Move a concrete value to its owner. Avoid cloning just to satisfy the borrow checker.
- Try immutable static storage first for fixed data shared for the program lifetime. Borrow buffers or use small local arrays for bounded work. Account for stack and future size. Use heap storage for large or dynamic inputs.
- Start concrete. Use generics only for real type variation or a required relationship. Consider enums for closed variants. Prefer borrowed trait objects for scoped runtime dispatch. Reserve `Arc<dyn Trait>` for both shared ownership across threads and runtime dispatch. Use `Arc<Concrete>` for sharing alone.
- Return `Result` for recoverable failures and `Option` for normal absence. Propagate errors with `?` or return the existing result directly. Preserve the cause. Avoid `unwrap` and `expect` for fallible input or I/O.

## Topic guides

For a narrow question answered above, stop here. Otherwise read only the relevant guides. Paths are relative to this skill.

- Borrow conflicts and lifetimes use `references/ownership-and-borrowing.md`.
- Capacity and buffer sizing use `references/allocation.md`.
- Error design, context and panic policy use `references/error-handling.md`.
- Type boundaries use `references/types-and-traits.md`.
- Public contracts use `references/api-design.md`.
- Tasks, cancellation, locks and atomics use `references/async-and-concurrency.md`.
- Collections use `references/iterators-and-collections.md`.
- Profiling uses `references/performance.md`. For benchmark comparisons use `ae:benchmark` or `$ae:benchmark`.
- Soundness and foreign calls use `references/unsafe-and-ffi.md`.
- Untrusted data uses `references/security-and-input.md`.
- Tests use `references/testing.md`.
- Module boundaries use `references/project-structure.md`.
- Naming uses `references/style-and-naming.md`.
- Broad reviews use `references/antipatterns.md`. Background is in `references/sources.md`.

For implementation, check the affected package and supported feature sets using `references/tooling-and-ci.md`. Report changes, evidence and limits.
