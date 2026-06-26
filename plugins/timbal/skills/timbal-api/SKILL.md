---
name: timbal-api
description: "Timbal API reference — Elysia (Bun) with @timbal-ai/timbal-sdk. Route patterns, auth plugin, KB queries, workforce proxying, file uploads, cron. TRIGGER when: API routes, api/src/, TS SDK, frontend↔API, workforce, KB endpoints, cron. Also: Elysia, callWorkforce, streamWorkforce, query, uploadFile, @elysiajs/cron."
---

# Timbal API — SDK & Elysia Reference

This skill is for writing **runtime code** in the user's API — the Elysia backend that proxies Timbal platform operations via `@timbal-ai/timbal-sdk`.

> **Build-time vs Runtime:** You (the agent) use Timbal MCP tools (`codegen`, `query_knowledge_base`, etc.) at build time. The SDK documented here is what the user's *deployed app* uses at runtime. Never mix these up — MCP tools are for you, SDK is for the user's code.

> **Working on the UI?** See the `timbal-ui` skill for the full frontend reference.

---

## Architecture

```
UI (React + Vite)          API (Elysia + Bun)              Timbal Platform
-----------------          ------------------              ----------------
fetch("/api/...")  ------> routes --> timbal SDK ---------> KBs, Workforces,
                           (all platform access)            Files, Sessions
```

The UI has no SDK dependency and no direct platform access. Every operation — KB queries, workforce calls, file uploads, session info — goes through the API. This keeps auth and logging in one place.

---

## Auth — SDK Elysia Plugin

Authentication is provided by the SDK's built-in Elysia plugin. **Never write custom auth middleware — use the plugin.**

```typescript
import { timbalAuth } from "@timbal-ai/timbal-sdk/elysia";

const app = new Elysia()
  .use(timbalAuth())     // provides auth routes + middleware
  .use(myRoutes)
  .listen(3000);
```

`timbalAuth()` does three things automatically:
1. **Registers auth routes** at `/auth/*` (OAuth, magic link, token refresh, logout)
2. **Resolves tokens** from Bearer header or `timbal_project_access_token` cookie
3. **Injects `timbal` and `token`** into every route handler via `.derive()`

The injected `timbal` is already scoped to the authenticated user's token — just use it directly.

**Optional config:**
```typescript
timbalAuth({
  loginPage: "./src/pages/login.html",  // custom login page (or `false` to disable)
  afterLoginRedirect: "/",               // redirect after login
  publicPaths: ["/webhook"],             // additional paths that skip auth
})
```

**Auth behavior by environment:**
- **Local dev** (no `TIMBAL_PROJECT_ID`): auth is skipped, all routes accessible
- **Production** (`TIMBAL_PROJECT_ID` set): full auth enforcement — 401 on API calls, 302 redirect for browser navigation

**Never modify auth code.** The plugin handles OAuth (GitHub, Google, Microsoft), magic links, token refresh, cookie management, and route guarding.

---

## Project Structure

```
api/
└── src/
    ├── index.ts              # App setup, plugins, error handler, mount at / and /api
    └── routes/
        ├── healthcheck.ts    # GET /healthcheck
        ├── session.ts        # GET /me
        ├── workforce.ts      # Workforce proxy routes
        └── kb.ts             # KB query routes (example)
```

The auth middleware and routes come from the SDK plugin — they are NOT project files.

---

## Adding a New Route

1. Create `src/routes/my-feature.ts`:

```typescript
import { Elysia, t } from "elysia";

export const myFeatureRoutes = new Elysia({ prefix: "/my-feature" })
  .get(
    "/",
    async ({ timbal }: any) => {
      // `timbal` is already scoped to the authenticated user
      return await timbal.someMethod();
    },
    {
      detail: {
        summary: "Description for docs",
        tags: ["MyFeature"],
      },
    },
  );
```

2. Register in `src/index.ts`:

```typescript
import { myFeatureRoutes } from "./routes/my-feature";

const coreApp = new Elysia()
  .use(timbalAuth())
  // ... existing routes
  .use(myFeatureRoutes);  // add here
```

### Key conventions

- Access `timbal` from the handler context — it's injected by the auth plugin, no import needed
- Use `t.Object()` / `t.String()` / `t.Any()` from Elysia for body/params validation
- Add `detail` objects with `summary`, `description`, and `tags` for auto-generated Swagger docs
- `coreApp` is mounted at both `/` and `/api` — routes work under both prefixes

### Error handling

The global error handler catches `TimbalApiError` from the SDK:

```typescript
import { TimbalApiError } from "@timbal-ai/timbal-sdk";

.onError({ as: "global" }, ({ error, set }) => {
  if (error instanceof TimbalApiError) {
    set.status = error.statusCode >= 400 ? error.statusCode : 502;
    return { error: error.message };
  }
})
```

SDK errors propagate naturally — don't wrap every call in try/catch unless you need custom handling.

---

## SDK Methods Reference

All methods are available on the `timbal` instance injected into route handlers.

### Session & Project

```typescript
// Get authenticated user info
await timbal.getSession()
// Returns: { user_id, user_name, user_email, user_photo_url, user_phone, user_lang, access_level }

// Get project metadata (workforce items, config, roles)
await timbal.getProject()
// Returns: { id, name, description, has_ui, role, workforce: [...], ... }
```

### Knowledge Base Queries

#### TypeScript (`@timbal-ai/timbal-sdk`)

```typescript
await timbal.query(sql: string, params?: unknown[])
```

The SDK resolves `orgId` and `kbId` automatically from the project's environment variables. **Do not pass `orgId` or `kbId`** unless the user explicitly wants to query a different knowledge base from another project.

```typescript
// Standard usage — no context needed
await timbal.query('SELECT * FROM "Documents" LIMIT 10')

// Parameterized query
await timbal.query(
  'SELECT * FROM "Documents" WHERE category = $1',
  ["tutorials"]
)

// Search functions (same DuckDB syntax as MCP queries)
await timbal.query(
  'SELECT * FROM hybrid_search(\'Documents\', $1, $2, k=5)',
  ["search query", "search query"]
)

// ONLY if querying a different project's KB (rare, must be explicitly requested)
await timbal.query('SELECT 1', [], { orgId: "10", kbId: "48" })
```

#### Python (workforce — `timbal` package)

Two entry points, both env-resolved by default:

1. **`timbal.tools.KnowledgeBaseQuery`** — a framework `Tool` you add to an `Agent`. The LLM sees only `sql` / `params` / `explain`. **This is the default for agent KB access.**
2. **`timbal.platform.knowledge_bases.query`** — the low-level async function `KnowledgeBaseQuery` wraps. Use it directly inside Custom tool bodies, workflow steps, scripts, or anywhere you are not exposing a Tool to the LLM.

Both call **K2** `POST /orgs/{org_id}/k2/{kb_id}/query` (DuckDB SQL, same search helpers as MCP) and share the same id resolution order:

> explicit args → run-context `platform_config.subject.org_id` (org only) → env `TIMBAL_ORG_ID` / `TIMBAL_KB_ID`.

**Env-first — omit `org_id` / `kb_id` by default.** `TIMBAL_ORG_ID` is always set on `test` / `get-flow` codegen runs (and deployed workforces); `TIMBAL_KB_ID` is also set when the project has a linked KB. Passing ids explicitly couples the workforce to a specific KB at code time. **Only pass them when targeting a different KB** (external corpus, cross-project) — `org_id` still resolves from the env when you only override `kb_id`.

```python
from timbal.platform.knowledge_bases import query

# Default — project KB from TIMBAL_ORG_ID / TIMBAL_KB_ID.
rows = await query(
    "SELECT * FROM hybrid_search('vectors.files', $1, $2, k=10)",
    ["industrial panel pc", "industrial panel pc"],
)

# Only when explicitly targeting a different KB.
rows = await query("SELECT 1", [], org_id="1", kb_id="13")
```

- **`legacy=True`** uses the old `/kbs/{kb_id}/query` API if you must hit a legacy KB.
- **`explain=True`** (K2 only) forwards the explain flag to the platform.
- Return value is parsed JSON (K2 responses usually include `rows`, `columns`, etc.).

**For agent tool surfaces**, prefer `timbal-codegen add-tool --type KnowledgeBaseQuery --config '{"about": "..."}'` (no ids — env resolves). Drop to `add-tool --type Custom` with a `query(...)` body only when you need fixed SQL templates, input validation, or post-processing the model shouldn't write. See the `timbal-codegen` skill for the full command reference.

**Exposing KB queries as an API route:**

```typescript
export const kbRoutes = new Elysia({ prefix: "/kb" })
  .post(
    "/query",
    async ({ body, timbal }: any) => {
      return await timbal.query(body.sql, body.params);
    },
    {
      body: t.Object({
        sql: t.String(),
        params: t.Optional(t.Array(t.Unknown())),
      }),
      detail: { summary: "Query the knowledge base", tags: ["KB"] },
    },
  );
```

### Workforce (Agents & Workflows)

```typescript
// List all running workforce components
await timbal.listWorkforces()
// Returns: WorkforceItem[] — { id?, uid?, type?, name?, description? }

// Sync call — returns full response
await timbal.callWorkforce(identifier: string, input?: Record<string, unknown>)
// identifier can be uid, name, or id

// SSE streaming — returns Response with readable body
await timbal.streamWorkforce(identifier: string, input?: Record<string, unknown>)
```

Platform credentials are injected automatically in remote mode — no manual config needed.

**Standard workforce proxy routes (from the blueprint):**

```typescript
export const workforceRoutes = new Elysia({ prefix: "/workforce" })
  .get(
    "/",
    async ({ timbal }: any) => {
      return await timbal.listWorkforces();
    },
    { detail: { summary: "List all workforces", tags: ["Workforce"] } },
  )
  .post(
    "/:id",
    async ({ params, body, timbal }: any) => {
      return await timbal.callWorkforce(params.id, body ?? {});
    },
    {
      params: t.Object({ id: t.String() }),
      body: t.Any(),
      detail: { summary: "Call a workforce component", tags: ["Workforce"] },
    },
  )
  .post(
    "/:id/stream",
    async ({ params, body, timbal }: any) => {
      return await timbal.streamWorkforce(params.id, body ?? {});
    },
    {
      params: t.Object({ id: t.String() }),
      body: t.Any(),
      detail: { summary: "Stream a workforce component", tags: ["Workforce"] },
    },
  );
```

### File Uploads

```typescript
// Upload from disk path
await timbal.uploadFile(filePath: string)
// Returns: { id, name, content_type, content_length, url, created_at }

// Upload from memory buffer
await timbal.uploadFileFromBuffer(
  data: ArrayBuffer | Uint8Array,
  filename: string,
  contentType?: string   // defaults to "application/octet-stream"
)
```

**File upload route example:**

```typescript
export const fileRoutes = new Elysia({ prefix: "/files" })
  .post(
    "/upload",
    async ({ body, timbal }: any) => {
      const buffer = await body.file.arrayBuffer();
      return await timbal.uploadFileFromBuffer(
        buffer,
        body.file.name,
        body.file.type,
      );
    },
    {
      body: t.Object({ file: t.File() }),
      detail: { summary: "Upload a file", tags: ["Files"] },
    },
  );
```

### Scoped Clients

```typescript
// Create a client scoped to a different token
const scopedTimbal = timbal.as("other-token");

// Create a client with config overrides
const scopedTimbal = timbal.as({ orgId: "other-org" });
```

This is used internally by the auth middleware. You rarely need it in route handlers since `timbal` is already scoped.

### Low-Level API Client

For custom requests not covered by the SDK methods:

```typescript
const client = timbal.getApiClient();
await client.get("orgs/10/custom-endpoint");
await client.post("orgs/10/custom-endpoint", { data: "value" });
```

---

## Environment Variables

| Variable | Purpose |
|----------|---------|
| `PORT` | Server port (default: 3000) |
| `NODE_ENV` | `development` or `production` |
| `TIMBAL_PROJECT_ID` | Enables auth enforcement. Unset = local dev mode |
| `TIMBAL_ORG_ID` | Organization ID (auto-resolved by SDK) |
| `TIMBAL_API_KEY` | API key for server-to-server auth |
| `TIMBAL_BASE_URL` | API base URL (default: `https://api.timbal.ai`) |
| `TIMBAL_KB_ID` | Knowledge base ID (auto-resolved by SDK) |
| `TIMBAL_PROJECT_ENV_ID` | Environment ID for deployment resolution |

These are set automatically when the project is deployed on Timbal. For local dev, use `.env`.

---

## Data Flow Summary

Every request follows the same path:

```
UI: authFetch("/api/...") --> API route --> timbal SDK --> Timbal Platform --> response back
```

| Operation | API Route | SDK Call |
|-----------|-----------|---------|
| KB query | `POST /api/kb/query` | TS: `timbal.query(sql, params)` · Python workforce: `await query(sql, params)` from `timbal.platform.knowledge_bases` |
| Workforce (sync) | `POST /api/workforce/:id` | `timbal.callWorkforce(id, body)` |
| Workforce (stream) | `POST /api/workforce/:id/stream` | `timbal.streamWorkforce(id, body)` |
| Session info | `GET /api/me` | `timbal.getSession()` |
| List workforces | `GET /api/workforce` | `timbal.listWorkforces()` |
| File upload | `POST /api/files/upload` | `timbal.uploadFileFromBuffer(data, name, type)` |
| Project metadata | `GET /api/project` | `timbal.getProject()` |

---

## Scheduled Tasks (Cron)

Use `@elysiajs/cron` — the official Elysia plugin for periodic jobs. It is already included in the blueprint dependencies.

```typescript
import { cron, Patterns } from "@elysiajs/cron";
```

### Registering a cron job

Add `.use(cron({...}))` in `src/index.ts` alongside other plugins:

```typescript
import { cron } from "@elysiajs/cron";

const coreApp = new Elysia()
  .use(timbalAuth())
  .use(
    cron({
      name: "daily-sync",
      pattern: "0 0 * * *",       // midnight every day
      run() {
        console.log("Running daily sync");
        // your logic here
      },
    })
  )
  .use(healthcheckRoutes)
  // ...
```

### `cron()` config fields

| Field | Type | Description |
|-------|------|-------------|
| `name` | `string` | **Required.** Registers to `store.cron[name]` for runtime control |
| `pattern` | `string` | Cron expression — 6 fields (second minute hour day month weekday) or 5 fields (no seconds) |
| `run` | `() => void` | Callback executed on each trigger |
| `timezone` | `string` | IANA timezone, e.g. `"America/New_York"` |
| `maxRuns` | `number` | Stop after N executions |
| `catch` | `boolean` | Continue on unhandled errors (default: false) |

### Common patterns with `Patterns` helper

```typescript
import { Patterns } from "@elysiajs/cron";

Patterns.everySeconds(30)       // "*/30 * * * * *"
Patterns.everyMinutes(5)        // "0 */5 * * * *"
Patterns.everyHours(2)          // "0 0 */2 * * *"
Patterns.everyDayAt("03:00")    // "0 0 3 * * *"
Patterns.everyWeekOn(Patterns.MONDAY, "09:00")
Patterns.everyWeekdayAt("17:00")
```

### Controlling jobs at runtime

Cron jobs are exposed on `store.cron.<name>` — you can stop, start, or trigger them from route handlers:

```typescript
// Manual trigger endpoint
.get("/trigger-sync", ({ store: { cron: { "daily-sync": job } } }) => {
  job.trigger();
  return { triggered: true };
})

// Stop/start
.get("/pause-sync", ({ store: { cron: { "daily-sync": job } } }) => {
  job.stop();
  return { paused: true };
})
```

### Cron + Timbal SDK

The `timbal` instance from the auth middleware is **not** available inside cron callbacks (cron runs outside the request lifecycle). Create a standalone SDK instance for cron jobs:

```typescript
import Timbal from "@timbal-ai/timbal-sdk";

const timbal = new Timbal();  // reads from env vars

const coreApp = new Elysia()
  .use(timbalAuth())
  .use(
    cron({
      name: "periodic-report",
      pattern: Patterns.everyDayAt("08:00"),
      async run() {
        // Use the standalone instance — not the request-scoped one
        await timbal.callWorkforce("report-agent", {
          message: "Generate daily report",
        });
      },
    })
  )
```

This standalone `Timbal()` uses the same env vars (`TIMBAL_ORG_ID`, `TIMBAL_PROJECT_ID`, `TIMBAL_API_KEY`) — it just isn't scoped to a specific user's token.
