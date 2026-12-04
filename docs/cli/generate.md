# `efc generate`

Scaffold boilerplate files without hand-writing them. Generators automatically detect the project language using `tsconfig.json`:

- If a `tsconfig.json` file exists, generators create TypeScript (`.ts`) files.
- Otherwise, generators create JavaScript (`.js`) files.

All generators refuse to overwrite existing files.

The command also accepts the alias `efc g`.

---

## `efc generate route <routePath>`

Creates a route module at `src/api/<routePath>.ts` or `src/api/<routePath>.js`, depending on the project language.

```bash
efc generate route users
efc generate route users/[id]
efc generate route posts/[slug]/comments
```

The generated file exports `GET`, `POST`, and `meta`:

TypeScript example:

```ts
// src/api/users.ts
import type { Request, Response } from 'express';
import type { RouteMeta } from 'express-file-cluster';

export const meta: RouteMeta = {
  GET: {
    description: 'TODO: describe this endpoint.',
    request: {
      headers: {
        // 'Content-Type': 'application/json'
      },
      query: {
        // search: 'query'
      },
    },
    response: {
      status: 200,
      body: {
        message: 'OK'
      }
    }
  },
  POST: {
    description: 'TODO: describe this endpoint.',
    request: {
      body: {
        // name: 'string'
      }
    },
    response: {
      status: 201,
      body: {
        message: 'Created'
      }
    }
  }
};

export const GET = async (req: Request, res: Response) => {
  res.json({ message: 'OK' });
};

export const POST = async (req: Request, res: Response) => {
  res.status(201).json({ message: 'Created' });
};
```

JavaScript example:

```js
// src/api/users.js
export const meta = {
  GET: {
    description: 'TODO: describe this endpoint.',
    request: {
      headers: {
        // 'Content-Type': 'application/json'
      },
      query: {
        // search: 'query'
      },
    },
    response: {
      status: 200,
      body: {
        message: 'OK'
      }
    }
  },
  POST: {
    description: 'TODO: describe this endpoint.',
    request: {
      body: {
        // name: 'string'
      }
    },
    response: {
      status: 201,
      body: {
        message: 'Created'
      }
    }
  }
};

export const GET = async (req, res) => {
  res.json({ message: 'OK' });
};

export const POST = async (req, res) => {
  res.status(201).json({ message: 'Created' });
};
```

The path argument is relative to `src/api/`. Parent directories are created automatically.

| Command | Output file | Route URL |
|---|---|---|
| `efc generate route health` | `src/api/health.ts` or `src/api/health.js` | `/health` |
| `efc generate route users/[id]` | `src/api/users/[id].ts` or `.js` | `/users/:id` |
| `efc generate route posts/[slug]/comments` | `src/api/posts/[slug]/comments.ts` or `.js` | `/posts/:slug/comments` |

---

## `efc generate task <name>`

Creates a task module at `src/tasks/<name>.ts` or `src/tasks/<name>.js`, depending on the project language.

```bash
efc generate task SendEmail
efc generate task ResizeImage
efc generate task ProcessPayment
```

The generated file exports a `defineTask` skeleton.

TypeScript example:

```ts
// src/tasks/SendEmail.ts
import { defineTask } from 'express-file-cluster/tasks';

interface SendEmailPayload {
  // TODO: define payload fields
}

export default defineTask<SendEmailPayload>(async (payload) => {
  // TODO: implement task logic
  console.log('[Task:SendEmail]', payload);
});
```

JavaScript example:

```js
// src/tasks/SendEmail.js
import { defineTask } from 'express-file-cluster/tasks';

export default defineTask(async (payload) => {
  // TODO: implement task logic
  console.log('[Task:SendEmail]', payload);
});
```

The task is registered automatically when the app starts — no extra wiring required.

---

## `efc generate middleware <name>`

Creates a middleware module at `src/middlewares/<name>.ts` or `src/middlewares/<name>.js`, depending on the project language.

```bash
efc generate middleware authorize
efc generate middleware validateBody
efc generate middleware requestLogger
```

The generated file exports a middleware function.

TypeScript example:

```ts
// src/middlewares/authorize.ts
import type { Request, Response, NextFunction } from 'express';

export function authorize(req: Request, res: Response, next: NextFunction): void {
  // TODO: implement middleware logic
  next();
}
```

JavaScript example:

```js
// src/middlewares/authorize.js
export function authorize(req, res, next) {
  // TODO: implement middleware logic
  next();
}
```

---

## `efc generate migration <name>`

Creates `src/migrations/<UTC timestamp>_<snake_name>.ts` (`.js` without a `tsconfig.json`) with `up` / `down` stubs.

```bash
efc generate migration AddOrders
```

Example output:

```text
src/migrations/20261010120000_add_orders.ts
```

Run it with `efc db migrate`. See [Migrations & Seeds](../guides/migrations.md).

---

## `efc generate seed <name>`

Creates `src/seeds/<snake_name>.ts` (`.js` without a `tsconfig.json`) exporting a default seed function.

```bash
efc generate seed InitialUsers
```

Run it with `efc db seed` or `efc db seed <snake_name>`.

---

## Error: file already exists

If the target file already exists, the generator prints an error and exits with code 1 — it never overwrites existing files:

```text
File already exists: src/api/users/[id].ts
```
