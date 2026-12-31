# Unsafe and FFI

Keep `unsafe` rare, small, documented and tested. A lint marked (pedantic), (nursery) or (restriction) is off by default.

## Contents

- Unsafe code: rules 1 to 7
- FFI: rules 8 to 12

## Unsafe code

1. **Write `unsafe` only when safe Rust cannot express the code.** FFI, a low-level data structure, or a hot path that a profile proved. "It is faster" without a measurement is not a reason.
   Why: the compiler cannot check unsafe code, and each block asks every reader for trust.
   Check: `#![forbid(unsafe_code)]` in a crate that needs none (rustc `unsafe_code` lint).

2. **Wrap unsafe code in a safe API.** No input to the safe API may cause undefined behavior. Keep the code that upholds the invariant in its own module with private fields.
   Why: safety depends on every line that can touch those fields, and privacy is what limits that set.

3. **Each `unsafe` block has a `// SAFETY:` comment** that says why each precondition holds. Keep blocks small, with one unsafe operation each where you can.

   ```rust
   // SAFETY: `idx < self.len` was checked above, and the buffer
   // behind `self.ptr` holds `self.len` elements.
   let slot = unsafe { self.ptr.add(idx) };
   // SAFETY: `slot` is in bounds and the element is initialized.
   let item = unsafe { &*slot };
   ```

   Check: `clippy::undocumented_unsafe_blocks` (restriction), `clippy::multiple_unsafe_ops_per_block` (restriction).
   Sources differ here. Canonical's guide asks for a `// SAFETY:` comment on an `unsafe fn` as well. This guide follows the Rust API Guidelines and Clippy: an `unsafe fn` gets a `# Safety` doc section (rule 4), because callers read it in rustdoc.

4. **Each `unsafe fn` has a `# Safety` doc section** that lists what the caller must uphold.
   Check: `clippy::missing_safety_doc` (public functions only).

5. **Use explicit `unsafe {}` blocks inside an `unsafe fn`.**
   Why: "unsafe to call" and "does unsafe things here" are two separate facts. The 2024 edition warns on the implicit form.
   Check: rustc `unsafe_op_in_unsafe_fn` (allow by default before the 2024 edition, warn from 2024).

6. **A safe function does not dereference a raw pointer it receives.** Make the function `unsafe` or take a reference.
   Check: `clippy::not_unsafe_ptr_arg_deref` (public functions only).

7. **Run tests under Miri for any crate with unsafe code.** `cargo +nightly miri test`. Mark tests Miri cannot run with `#[cfg_attr(miri, ignore)]`.
   Why: Miri finds out-of-bounds access, use after free and aliasing errors on the paths your tests run. A clean run proves nothing about other paths, and Miri cannot run most FFI calls.

## FFI

8. **Use `#[repr(C)]` on every type that crosses the boundary**, and `CString` and `CStr` for C strings.
   Why: the Rust layout is not specified, and Rust strings have no trailing NUL.

9. **Generate bindings with `bindgen`, `cbindgen` or `cxx`.**
   Why: the compiler does not check hand-written `extern` signatures against the C header, and a wrong signature is undefined behavior.

10. **Do not let a panic cross an `extern "C"` function.** Catch it with `catch_unwind` and return an error code, or declare `extern "C-unwind"` when unwinding across is intended.
    Why: a panic that reaches an `extern "C"` boundary aborts the process.

11. **Make ownership across the boundary explicit.** The side that allocates also frees, with the same allocator. Wrap a foreign resource in a Rust type whose `Drop` releases it.
    Why: this prevents leaks and double frees, including on early return.

12. **Model nullable pointers and callbacks as `Option`.** `Option<&T>`, `Option<Box<T>>` and `Option<extern "C" fn(...)>` have the same size as a pointer, with `None` as null. Use `Option<Box<T>>` only for memory Rust allocated and gets back, and `Option<&T>` only when C promises an aligned, valid pointer for the whole borrow. Otherwise take a raw pointer and check it.

## Test the safety argument

Trace safe callers through panic, unwind, partial initialisation and drop. Check that resources are released exactly once. Verify foreign ownership, callback lifetime, ABI and nullability against the foreign contract.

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
