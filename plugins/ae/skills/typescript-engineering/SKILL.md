---
name: typescript-engineering
description: Implement, refactor or review TypeScript applications and libraries, especially inferred types, runtime data validation, async APIs and package exports.
---

# TypeScript Engineering

## Workflow

1. Inspect the relevant code, package scripts, `tsconfig`, runtime target, framework, and local conventions.
2. Follow the project's module system, supported TypeScript version, lint rules, and dependency policy.
3. Model domain states explicitly with discriminated unions and narrow types. Avoid `any`; use `unknown` at untrusted boundaries and narrow it.
4. Remember that TypeScript types are erased. Validate external input, persisted data, and network responses at runtime using existing project patterns.
5. Keep async error handling, cancellation, resource cleanup, and promise ownership explicit.
6. Preserve public API compatibility and account for callers before changing exported types or behavior.
7. For implementation tasks, make the smallest coherent change. Review the diff for type escapes, unrelated changes and missing failure cases.

## Quality Bar

- Prefer strict, understandable types over clever conditional-type machinery.
- Avoid assertions that hide unverified assumptions; explain necessary assertions at the boundary.
- Treat serialization, number precision, time zones, and JavaScript runtime behavior as separate concerns from compile-time types.
- Do not add a dependency for trivial functionality.
- Report only verification commands that were actually run.

## Verify both contracts

- Identify the package manager from workspace configuration and lockfiles. Run affected format, lint, type-check and test scripts. A transpiling test runner can pass with type errors.
- For exported APIs, exercise inference at a consumer call site and include an invalid call in the existing type-test harness. For packaging changes, build and resolve the emitted declarations and runtime exports from a supported consumer.
- For external data, test malformed values and distinguish missing fields from explicit nulls where the contract differs. For cancellation, cover an already-aborted signal and abort during work. Check listener cleanup on success and failure.

## Report

Summarize behavior, important type or runtime boundary choices, verification, and limitations.
