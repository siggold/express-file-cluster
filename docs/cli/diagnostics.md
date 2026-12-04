# Diagnostics — `efc routes` / `efc tasks` / `efc doctor`

The three diagnostic commands inspect your project without starting the server.

---

## `efc routes`

Prints the route table resolved from the `src/api/` directory.

```bash
efc routes
```

**Sample output:**

```
  Route Table
  ────────────────────────────────────────────────────────────
  /health                              src/api/health.ts
  /users                               src/api/users/index.ts
  /posts/:slug/comments                src/api/posts/[slug]/comments.ts
  /users/:id                           src/api/users/[id].ts
  ────────────────────────────────────────────────────────────

  4 route(s) found
```

Static routes appear before dynamic routes (routes with `:param` segments), matching the registration order used at runtime.

**When to use:** after adding, renaming, or moving route files to verify the URL mapping is what you expect.

**Lookup order for the routes directory:** `src/api/` → `api/` → `dist/api/` (first that exists). This is a fixed convention — there is no `apiDir` config option.

---

## `efc tasks`

Lists the top-level `.ts`, `.js`, `.mts`, and `.mjs` task files without loading their modules.

```bash
efc tasks
```

**Sample output:**

```
  Background Tasks

  SendEmail
  ResizeImage
  ProcessPayment
```

Each name corresponds to a file basename without extension. That is the string to pass to `enqueue()`.

**Lookup order for the tasks directory:** `src/tasks/` → `tasks/` → `dist/tasks/` (first that exists). This is a fixed convention — there is no `tasksDir` config option.

### Dead-letter queue: `efc tasks failed | retry | purge`

Jobs that exhausted their retries stay in the backend's failed set. These commands connect to it directly, so they work against a running app from any shell:

```bash
efc tasks failed                      # failed jobs + queue counts
efc tasks failed --name SendEmail -n 50
efc tasks failed --json               # machine-readable
efc tasks retry 1842 1843             # re-queue (one more attempt each)
efc tasks retry --all
efc tasks purge 1842                  # delete
efc tasks purge --all
```

```
  Queue waiting=0  active=1  delayed=2  completed=318  failed=1

  ✗ SendEmail #1842  attempts=4  2026-10-10T12:00:01.000Z
    SMTP connection refused
    data: {"to":"ada@example.com","subject":"Welcome"}
```

| Option | Meaning |
|---|---|
| `--backend <bullmq\|pg-boss>` | Default: BullMQ if `REDIS_URL` is set, else pg-boss for a `postgres` `DATABASE_URL` |
| `--queue <name>` | `tasks.queue` from `ignite()` (default `efc`) |
| `--redis-url <url>` | BullMQ connection (default `REDIS_URL`, from the environment or `.env`) |
| `--database-url <url>` | pg-boss connection (default `DATABASE_URL`) |

---

## `efc doctor`

Validates your project setup and reports any problems.

```bash
efc doctor
```

| Check | What it validates |
|---|---|
| `package.json` exists | Project root has a `package.json` |
| `tsconfig.json` exists | Required if the project has a root `index.ts` or TypeScript source under `src/`. Declaration files alone do not require a config. |
| `src/api` exists | Route directory is present |
| `DATABASE_URL` set | Warns if unset; configure it only if needed by your app |
| `JWT_SECRET` set | Warns if unset; configure it only if needed by your app |

For example, a JavaScript project with neither optional variable set reports:

```
  EFC Doctor

  ✓  package.json exists
  ✓  src/api directory exists
  !  DATABASE_URL set
       → Set DATABASE_URL in .env if your app uses a database
  !  JWT_SECRET set
       → Set JWT_SECRET in .env if your app uses token authentication

  Required checks passed with warnings.
```

The command reads both the current environment and `.env` in the project root.
It exits with code `1` if a required check fails, or `0` if only optional warnings are present.
