# EFC — What Does NOT Exist

This module is the anti-hallucination guard. Before suggesting, generating, or writing EFC code, check this list. If something appears here, **it does not exist in the codebase** — do not generate it, reference it, or imply it works.

---

## Import paths that do NOT exist

```ts
// ❌ DOES NOT EXIST
import { ... } from 'express-file-cluster/db'
import { ... } from 'express-file-cluster/router'
import { ... } from 'express-file-cluster/cluster'
import { ... } from 'express-file-cluster/middleware'
import { ... } from 'express-file-cluster/errors'
import { ... } from 'express-file-cluster/config'
import { ... } from 'express-file-cluster/models'
```

Four import paths exist: (no suffix), `/auth`, `/tasks`, `/testing`. `/testing` exports `createTestApp` and `TestAppOptions`; it does not boot services or mock databases/tasks.

---

## Functions that do NOT exist

```ts
// ❌ NOT exported from any EFC path
createApp()
createTestApp()        // ← EXISTS only from express-file-cluster/testing; apiDir is test-only
createServer()
useMiddleware()
addRoute()
registerRoute()
mountRoute()
defineRoute()
defineMiddleware()
defineModel()          // ← WAIT — this DOES exist, from main path
createModel()          // ← does NOT exist (it's defineModel, not createModel)
defineTable()          // ← EXISTS (PostgreSQL-only, Prisma-style) — see api-surface.md
defineCollection()     // ← EXISTS (MongoDB-only, mongoose vocabulary) — see api-surface.md
Collection.findMany() / include               // ← defineTable vocabulary, NOT on defineCollection
Model.findMany() / findUnique() / groupBy()   // ← only on defineTable, NOT on defineModel
Table.find() / findById() / $gt / $inc        // ← defineModel vocabulary, NOT on defineTable
Table.findMany({ include })                   // ← EXISTS; so do relation filters `{ posts: { some } }` and nested writes `{ connect }` (defineTable only)
defineModel(..., { type: 'integer' | 'bigint' | 'decimal' | 'uuid' | 'json' })  // ← defineTable-only types
Model.updateOne(f, u, { upsert: true })       // ← no options arg; use Model.upsert(filter, create, update)
getModel()             // ← does NOT exist as a public export
useDatabase()
connectDatabase()
createTask()           // ← does NOT exist (it's defineTask)
addTask()
scheduleTask()         // ← does NOT exist — use defineTask({ schedule: '<cron>' }, handler)
validate() / useSchema() // ← does NOT exist — use `export const schema` in the route file
createLogger()         // ← does NOT exist — use logger / getLogger() from the main path
withTransaction()      // ← does NOT exist — it's transaction(fn) from the main path
withAuth()             // ← does NOT exist
protect()              // ← does NOT exist
authenticate()         // ← does NOT exist (it's requireAuth)
```

---

## Configuration patterns that do NOT exist

```ts
// ❌ No automatic efc.config.ts loading — ignite() does NOT read efc.config.ts
// The config file is informational only. You must import it yourself and pass it:
import config from './efc.config';
ignite(config);   // you wire this yourself

// ❌ No global middleware file (middlewares.ts or similar)
// Middleware is only wired via ignite({ globalMiddlewares }) or route exports

// ❌ No src/middleware/ auto-scanning
// EFC does NOT automatically scan a middlewares directory

// ❌ No plugins system yet (Phase 3)
ignite({ plugins: [...] })     // does NOT exist

// ❌ No apiDir / tasksDir / migrationsDir options — all are conventions:
//    src/api, src/tasks (non-recursive), src/migrations, src/seeds

// ✅ Request context DOES exist now (added 2026-07-19) — every request run through
// ignite() is wrapped in an AsyncLocalStorage context (packages/core/src/context.ts),
// and requireAuth populates it with the verified JWT payload:
import { getCurrentUser } from 'express-file-cluster/auth';
getCurrentUser()   // Record<string, unknown> | undefined — the auth payload, or
                   // undefined outside a request / on a route without requireAuth

// ❌ There is no general-purpose ctx object beyond the user payload — no
// import { ctx } from 'express-file-cluster', and no way to stash arbitrary
// per-request values yourself. getCurrentUser() is the only thing exposed.
```

---

## Route file features that do NOT exist

```ts
// ✅ Special exports: HTTP methods, `middlewares`, `schema` (validation), `meta` (dashboard docs).
// ❌ Everything else is ignored:
export const config = { ... }         // ignored
export const description = '...'      // ignored

// ❌ Default export is NOT used by the router
export default async function(req, res) { ... }   // NOT called as a route handler

// ✅ Catch-all / optional segments DO exist: [...slug] (≥1 segment, req.params.slug is string[]),
//    [[...slug]] (≥0), [[id]] (optional). A catch-all must be the LAST segment:
// src/api/[...slug]/edit.ts  → rejected at startup

// ❌ schema validators are not auto-detected from TypeScript types — export real validators
// (zod/valibot/arktype or anything with safeParse). EFC does not depend on zod.
```

---

## Task features that do NOT exist

```ts
// ❌ Task sub-directories not scanned
// src/tasks/email/SendEmail.ts   → NOT registered (only top-level files)

// ✅ Cron DOES exist: defineTask({ schedule: '0 * * * *', timezone: 'UTC' }, handler) — payload is {}
// ✅ pg-boss DOES exist: ignite({ tasks: { backend: 'pg-boss' } }) — uses databaseUrl
// ❌ No per-run payload for scheduled runs (always {}) and no "every N ms" interval option
// ❌ No built-in parent/child job tracking or job progress API
// ❌ No dead-letter web UI — use `efc tasks failed | retry | purge`
```

---

## CLI commands that do NOT exist

```bash
efc lint            # NOT IMPLEMENTED
efc deploy          # NOT IMPLEMENTED
efc db reset / fresh # NOT IMPLEMENTED
efc db push         # NOT IMPLEMENTED — that's `efc db sync` (or autoSync)
efc db pull         # PostgreSQL → defineTable; MongoDB → defineCollection inferred from sampled docs (--sample)
efc remove <item>   # NOT IMPLEMENTED — `efc add` copies files; delete them yourself
efc add <url|@ns/x> # NOT IMPLEMENTED — only the built-in registry (efc list); no third-party registries
```

`efc add | list | view | diff | init` DO exist (the feature registry, `docs/cli/add.md`). Custom auth entities can be scaffolded via `efc add auth --entity <name>`, `efc add auth:<name>`, or `efc add auth new <name>` (e.g. `efc add auth:merchant`).
OAuth sign-in exists only as registry items (`efc add auth@google`, `efc add auth@apple`) —
app code in `src/api/auth/<provider>/` + `src/lib/oauth`; there is NO framework OAuth API
(no `passport`, no `oauth` option on `ignite()`, no other providers).

Implemented commands: `start dev|prod`, `build prod`, `run tests`, `generate route|task|middleware|migration|seed`, `db generate|migrate|rollback|status|sync|pull|seed|studio`, `import-prisma`, `routes`, `tasks` (+ `failed|retry|purge`), `doctor`, `--version`.

`efc doctor` checks the environment and `.env`. Missing database or JWT settings are warnings, and JavaScript projects do not require `tsconfig.json`.

`efc db generate [name] [--allow-drop] [--tighten] [--verify]` DOES exist: it replays the
migrations into a throwaway schema/database, diffs the models against it and writes
`src/migrations/<ts>_<name>.(ts|js)`. Flags: `efc db sync --dry-run --exit-code` (exit 2 on
drift), `efc db migrate --baseline` (record as applied without running).

---

## Database features that do NOT exist

```ts
// ✅ PostgreSQL DOES exist (Drizzle) — same defineModel API. ids are UUIDs there.
// ✅ transaction(fn) DOES exist (main path). MongoDB needs a replica set.
// ✅ Tables are created and reconciled automatically on first use (autoSync, default on):
//    add column, change type (with cast), drop stale NOT NULL, rebuild enum CHECK,
//    create/drop EFC-named indexes. `efc db sync --dry-run` prints the SQL.
// ✅ Sync RENAMES a column when the field declares `renamedFrom: 'oldName'` (PostgreSQL);
//    on MongoDB `efc db generate` writes the `$rename` migration.
// ❌ Sync never DROPS columns, never adds NOT NULL and never deletes rows — that's
//    `efc db generate <name> --allow-drop` / `--tighten` (explicit, reviewed migrations).
//    Splits and backfills still need a hand-written migration (db.query()).
// ✅ `efc db generate` writes migrations from model diffs; `efc db pull` writes defineTable
//    (PostgreSQL) or defineCollection (MongoDB, from sampled documents) files, and
//    `efc import-prisma` writes defineTable files.
// ❌ No joins in the model API — populate does a second query; for SQL joins use
//    Drizzle via Model.raw() or db.query().
// ❌ aggregate() is MongoDB-only (rejects on PostgreSQL).
// ❌ TTL indexes (expireAfterSeconds) are MongoDB-only.
// ❌ Filter operators beyond $eq $ne $gt $gte $lt $lte $in $nin $exists $regex $and $or
//    are rejected on PostgreSQL (they pass through to mongoose on MongoDB).
// ❌ Update operators beyond $set $unset $inc $push $pull likewise.

// db is the native client: mongoose Connection on MongoDB, pg Pool on PostgreSQL.
// db.query() exists only on PostgreSQL; db.model() only on MongoDB.

// ❌ '$increment' is NOT a `default` operator code, and never will be —
// mongoose resolves `default` synchronously, but an auto-increment needs an
// async read-modify-write against a counters collection. That functionality
// DOES exist (added 2026-07-19), just under a different field property:
{ orderNumber: { type: 'number', sequence: true, required: true } }
// FieldDefinition.default supports:
//   '$now' | '$uuid' | '$objectId' | '$timestamp' | '$shortId'
//   | '$currentUser' | `$currentUser.${string}`
// (see db/schema.ts STATIC_DEFAULT_OPERATORS / resolveDefault)
```

---

## Auth features that do NOT exist

```ts
// ✅ requireAuth('admin') DOES exist — it's an overload, not a separate function.
// Bare `requireAuth` just verifies the JWT. Called with role names it returns a
// middleware that also checks payload.role. Both forms use the same export.

// ❌ No refresh token mechanism in the framework itself
// (the create-efc-app scaffolder generates an app-level /auth/refresh route
// that stores a rotating refresh token in the DB — that's app code, not core)
refreshToken()          // does NOT exist as a core export

// ✅ Token revocation DOES exist — but only with ignite({ cache }):
//    await revokeSession(req, res)      — this token
//    await revokeAllSessions(userId)    — every token issued to the user before now
// revokeToken(res) still ONLY clears the cookie.
// ❌ No refresh-token rotation or session listing ("show my active devices") in core

// ✅ Generated 2FA supports TOTP/email OTP (init asks totp|email|both; each account chooses one).
// Enrollment/disable require current password; login verifies password + factor before tokens.
// Independent TWO_FACTOR_KEY encrypts secrets; codes are atomically consumed. This is app
// code, not a new core auth export. No recovery codes or automated lost-device recovery.
// ❌ Device-session list/revoke routes still return 501. Password changes DO verify
// the old password, persist a hash, and revoke access/refresh tokens.

// ❌ No per-route strategy override
// authStrategy is global — set once in ignite()
```

---

## Environment variables that EFC does NOT read automatically

`ignite()` reads app config only from the `EFCConfig` object it's given — it does not grab any of the following from `process.env` itself. Read them yourself (typically in `efc.config.ts`) and pass them in:

```
PORT              — NOT read by ignite(); pass config.port explicitly
                    (or: port: process.env.PORT ? Number(process.env.PORT) : undefined)
DATABASE_URL      — NOT read by ignite(); pass config.databaseUrl explicitly
                    (or: databaseUrl: process.env.DATABASE_URL)
JWT_SECRET        — NOT read by ignite(); pass config.jwtSecret explicitly
                    (or: jwtSecret: process.env.JWT_SECRET)
JWT_EXPIRES_IN    — NOT read by ignite(); pass config.jwtExpiresIn explicitly
                    (or: jwtExpiresIn: process.env.JWT_EXPIRES_IN)
COOKIE_DOMAIN     — NOT read by ignite(); pass config.cookieDomain explicitly
                    (or: cookieDomain: process.env.COOKIE_DOMAIN)
CORS_ORIGINS      — NOT read by ignite(); pass config.cors.origin explicitly
                    (or: cors: { origin: process.env.CORS_ORIGINS?.split(',') } )
REDIS_URL         — NOT read by ignite(); pass tasks.redisUrl explicitly
                    (or read it yourself: tasks: { redisUrl: process.env.REDIS_URL })

(The standalone CLI commands — efc db, efc tasks failed, efc doctor — DO read
DATABASE_URL / REDIS_URL from the environment or .env themselves.)
```

`NODE_ENV` is the one env var the framework *does* still read directly (cluster-in-production default, dev-only dashboard toggle, auth cookie `Secure` flag) — see `pre-flight.md`.

---

## Common wrong patterns

```ts
// ❌ Calling enqueue without configuring tasks in ignite()
ignite({ port: 3000 })   // no tasks config
await enqueue('SendEmail', payload)  // throws: Task queue not initialised

// ❌ Calling requireAuth before ignite() / configureAuth()
// In tests that mount handlers without calling ignite(), requireAuth will throw

// ❌ Accessing db before Pre-Flight completes
// In module-level or import-time code:
const conn = db.model('User')  // throws: db not ready

// ❌ Passing apiDir at all — it is not an option; src/api is found by convention
// (dev: src/api via tsx; prod: dist/src/api, emitted by `efc build prod`)

// ❌ With autoSync: false, using a model before `efc db sync` / a migration created its table
//    → "[EFC] <Model>: table "<t>" does not exist — autoSync is off…"
```

Since 0.11.0, WebSockets and OpenAPI are implemented. Read the new guides/API references before using them. Use `WS` file exports and `ignite({openapi})`/`generateOpenAPI`, with the four existing import paths only. No Socket.IO protocol, cross-worker broadcast bus, message-schema validator, Swagger UI, or automatic auth-policy inference is provided.

Since 0.12.0 tracing exception: HTTP/task instrumentation exists behind `tracing`, with app-owned SDK/exporter/context manager. No EFC OTLP endpoint/env config, auto-instrumentation installer, message tracing, SQL tracing or baggage propagation is supplied.
