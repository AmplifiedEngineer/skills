---
name: rust-engineering
description: Implement, refactor or review Rust features, errors and public APIs in Cargo projects. Use for ownership design, concrete types, trait boundaries, feature compatibility and package verification.
---

# Rust Engineering

## Workflow

1. Read the relevant modules, tests, `Cargo.toml`, workspace configuration, and local contributor instructions before proposing a design.
2. Follow the project's edition, MSRV, dependency policy, naming, and error conventions. Prefer the standard library when it is sufficient.
3. Start with concrete types and borrow for scoped access. Transfer ownership when one consumer needs the value. Avoid cloning solely to satisfy the borrow checker.
4. Keep public APIs small. Consider compatibility, trait bounds, feature flags, and downstream callers before changing exposed types or signatures.
5. Use explicit error types and preserve useful error context. Avoid panics in recoverable or input-dependent paths.
6. For implementation tasks, make the smallest coherent change and update tests and documentation for changed behaviour. For reviews, cite affected callers and explain the impact.
7. Inspect the final diff for accidental API, dependency, and unrelated changes.

## Choose the simplest representation

- Keep one implementation concrete. Introduce generics only when callers need type variation, a type relationship must be enforced, or static dispatch serves a real requirement. Keep parameters local to the operation where possible.
- For a closed set of variants, consider an enum. Use a trait object when runtime selection or type erasure is useful. Prefer a borrowed `&dyn Trait` for scoped use or `Box<dyn Trait>` for a single owner when indirection is needed.
- Reserve `Arc<dyn Trait>` for cases requiring both shared ownership across threads and dynamic dispatch. Prefer `Arc<Concrete>` when only thread-safe sharing is needed. Avoid spreading generics across callers just to remove a justified trait object.
- Preserve existing public contracts. Apply these preferences to design choices within scope.

## Choose storage before allocating

- Consider static storage first when the data naturally lives for the whole program. Prefer immutable `static` arrays or borrowed literals for shared fixed data. Use `const` for compile-time values when a single storage location is unnecessary.
- For local work, borrow existing storage or try a small fixed-size array before allocating on the heap. Check stack and async task size. Keep capacity local unless callers genuinely need a const generic.
- Use heap storage when sizes are dynamic, inline storage is too large or ownership requires it. Preserve valid input sizes. For bounded buffers, test at and beyond capacity and handle overflow explicitly.

## Quality Bar

- Make invalid states difficult to represent where practical.
- Keep synchronous and asynchronous boundaries explicit.
- Avoid unnecessary allocation, interior mutability, macros, and abstraction layers.
- Do not suppress warnings or lint findings without understanding their cause.
- Never claim a command or test passed unless it was run and its result observed.

## Verify the affected package

- For public changes, compile a representative downstream call. Check inference, trait bounds, exhaustive matches and error conversions. Update rustdoc and exercise examples.
- Test the default configuration and affected supported feature sets separately. Workspace feature unification can hide a missing dependency. Check a minimal build in isolation if supported.
- Follow repository scripts or scope Cargo checks, Clippy and tests with `-p <package>`. Run them sequentially. Check formatting and expand to affected dependants when shared contracts change.

## Report

Summarize behavior changed, important design choices, verification performed, and any known limitations.
