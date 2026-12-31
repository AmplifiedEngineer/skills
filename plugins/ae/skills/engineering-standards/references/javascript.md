# JavaScript standards

Language-specific engineering standards for JavaScript, from the team's base standards. RFC 2119 keywords (MUST, SHOULD) carry their standard meanings.

The general rules (PR readiness, size, test types, the mocking philosophy, deployment) live in the main engineering-standards skill. This file adds only the JS and TS specifics and does not restate them. The project's own conventions, config and linters win where they disagree with this file.

## Validation and parsing: use a schema validator

**Prefer a schema validator (Zod, Valibot, or whatever the project already uses) for validation and parsing** over hand-written type guards, manual `if` checks, or casting with `as`. A schema is one source of truth: it validates at runtime and gives you the static type (Zod's `z.infer`, Valibot's `v.InferOutput`), so the shape and the check can't drift.

**Validate at the boundaries of the application.** Parse untrusted or untyped data the moment it enters the app, then work with typed values inside. Boundaries include:

- HTTP request bodies, query params, route params, and headers.
- Environment variables and config files.
- Responses from external APIs and third-party services.
- Message-queue and event payloads.
- Anything typed `any` or `unknown`: `JSON.parse` output, untyped DB rows, files read off disk.

In an HTTP handler, use `schema.safeParse(input)` and return a 400 on failure. `schema.parse(input)` throws, and Express turns an uncaught throw into a 500, which tells the client the server broke. Use `schema.parse(input)` where a throw is the right outcome, such as a config load that should stop the process at startup. Never cast across a boundary (`input as User`): `as` is a compile-time assertion with no runtime check, so malformed data flows straight in.

Check: `@typescript-eslint/consistent-type-assertions` with `assertionStyle: 'never'` bans `as` casts. `@typescript-eslint/no-unsafe-assignment` flags an `any` value, such as `JSON.parse` output, assigned to a typed variable, and `@typescript-eslint/no-explicit-any` flags an explicit `any`. The type-aware rules in this file need type information, which typescript-eslint gets from its `projectService` or `project` option.

## Async: no floating promises

Every promise MUST be awaited, returned, or handled with `.catch`. A promise that nobody waits for hides its failure. Express 4 does not catch a rejected promise from an async handler, so the request can hang, or Node can exit on the unhandled rejection.

Check: `@typescript-eslint/no-floating-promises` flags a promise that is not awaited, returned or handled. `@typescript-eslint/no-misused-promises` flags an async function passed where a void-returning callback is expected, such as an async Express 4 handler. Both need type information.

## Tests

For Jest or Vitest mocks, see [the shared guide](../../typescript/references/testing.md) when installed. Otherwise follow the project test conventions.
