# TypeScript tests

## Testing: mocking in Jest or Vitest

**Prefer `mockDeep` for mocking objects, services, and interfaces.** Use `mockDeep<T>()` from `jest-mock-extended` (Jest) or `vitest-mock-extended` (Vitest) instead of hand-written `jest.fn()` object literals or `jest.mock()` module mocks.

Why:

- Type-safe: the mock is typed as `T`, so a change to the real interface breaks the test at compile time instead of passing against a stale shape.
- Deep by default: nested properties and methods are auto-stubbed, so `client.user.findMany()` works with no extra wiring.
- Less boilerplate: no per-method `jest.fn()`. The whole surface is mocked, and every call is a spy you can assert on.

This is the base rule "spy on the interface and verify call parameters" made concrete: a `mockDeep<T>()` is the typed interface spy. Inject it (constructor or parameter) rather than `jest.mock()`-ing the module, per the base rule "prefer dependency injection over global mocking".

### Pattern

```ts
// Jest: 'jest-mock-extended'   Vitest: 'vitest-mock-extended'
import { mockDeep, mockReset } from 'jest-mock-extended';
import type { OrderService } from './order-service';

const orders = mockDeep<OrderService>();  // fully typed, deep-mocked
beforeEach(() => mockReset(orders));       // fresh per test, no bleed

test('charges the customer once', async () => {
  orders.payments.charge.mockResolvedValue({ id: 'ch_1', status: 'paid' });
  await placeOrder(orders, cart);          // inject the mock
  expect(orders.payments.charge).toHaveBeenCalledWith(cart.total);
});
```

### When not to reach for mockDeep

- A single standalone function: `jest.fn()` or `vi.fn()` is enough.
- A module side effect you can't inject (a logger imported for its effect): `jest.mock()` or `vi.mock()` at the boundary.
- Anything the base rule says to leave alone: the database tables owned by another service, or a dependency you can exercise with a real object instead of a mock.

Check: we are not aware of a standard ESLint or typescript-eslint rule for the mock choice, so review it by hand.
