# Storage choices

- Consider static storage first when the data naturally lives for the whole program. Prefer immutable `static` arrays or borrowed literals for shared fixed data. Use `const` for compile-time values when a single storage location is unnecessary.
- For local work, borrow existing storage or try a small fixed-size array before allocating on the heap. Check stack and async task size. Keep capacity local unless callers genuinely need a const generic.
- Use heap storage when sizes are dynamic, inline storage is too large or ownership requires it. Preserve valid input sizes. For bounded buffers, test at and beyond capacity and handle overflow explicitly.
