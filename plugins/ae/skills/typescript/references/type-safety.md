# Type safety

- Prefer strict, understandable types over clever conditional-type machinery.
- Avoid assertions that hide unverified assumptions; explain necessary assertions at the boundary.
- Use exhaustive switches for closed unions and preserve literal inference with satisfies where useful. Keep type parameters local to the relationship they express.

## Common mistakes

- Repeating a bare string literal for a status, mode, or key. Define the values once in an `as const` object and derive the union type from it (`type Status = typeof Status[keyof typeof Status]`). Prefer that over a TS `enum`, which emits a runtime object and behaves differently under `const enum` and `isolatedModules`.
- Lint checks for the two points above: `no-restricted-syntax` with a `TSEnumDeclaration` selector bans enums, and `sonarjs/no-duplicate-string` (from `eslint-plugin-sonarjs`) flags a string literal repeated several times in a file.
