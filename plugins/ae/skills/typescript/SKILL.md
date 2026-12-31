---
name: typescript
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

## Select references

Read only the topics needed for the task. In reviews, use existing evidence and stay within the assigned scope.

- For inference and unions use `references/type-safety.md`.
- For parsing and serialisation use `references/runtime.md`.
- For promises, cancellation and cleanup use `references/async.md`.
- For latency and memory use `references/performance.md`.
- For Jest or Vitest mocks use `references/testing.md`.
- For exports, declarations and consumer checks use `references/library-design.md`.

For implementation, use the package manager declared by the project. Run the affected format, lint, type and test scripts. Report only observed results.
