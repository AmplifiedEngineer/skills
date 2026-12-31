# Package contracts

- Identify the package manager from workspace configuration and lockfiles. Run affected format, lint, type-check and test scripts. A transpiling test runner can pass with type errors.
- For exported APIs, exercise inference at a consumer call site and include an invalid call in the existing type-test harness. For packaging changes, build and resolve the emitted declarations and runtime exports from a supported consumer.

Check ESM and CommonJS entry points only where supported. Keep runtime exports consistent with declarations and avoid side effects during import.
