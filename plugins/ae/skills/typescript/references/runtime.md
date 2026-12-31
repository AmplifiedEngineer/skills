# Runtime boundaries

Parse unknown inputs once at the boundary using the existing schema library where available. Derive types from the schema. Test malformed input, absent fields and explicit null separately. Check precision loss, time zones and serialisation round trips. Preserve error causes without leaking input data.

### Pattern

Zod example (Valibot follows the same shape: define the schema, derive the type from it, parse at the edge):

```ts
import { z } from 'zod';

const CreateUser = z.object({
  email: z.string().email(),
  age: z.number().int().min(0),
});
type CreateUser = z.infer<typeof CreateUser>;  // type derived from the schema

app.post('/users', (req, res) => {
  const parsed = CreateUser.safeParse(req.body);  // returns a result, never throws
  if (!parsed.success) {
    res.status(400).json({ error: 'invalid user' });  // bad input is a client error, not a 500
    return;
  }
  const body = parsed.data;  // typed CreateUser from here on
});
```
