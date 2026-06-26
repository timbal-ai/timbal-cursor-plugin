---
name: timbal-codegen
description: "Workforce codegen via the timbal MCP `codegen` tool — reference for all codegen commands (get-flow, get-tools, add-tool, set-config, update, test, …). Load BEFORE modifying workflow.py. TRIGGER when: workflow.py / timbal.yaml changes, tools/steps/edges, models, params, uv.lock / dependency bumps, or mentions: codegen MCP, add-tool, remove-tool, add-step, set-config, set-param, add-edge, get-flow, get-tools, get-models, update, dry_run, packages, all_deps."
---

# Timbal Codegen — MCP reference

## What codegen is for

`the Timbal MCP `codegen` tool` is **the canonical entry point for any operation that modifies the project on the current branch.** It's not "the workflow editor"; it's the project mutation tool. Use it for:

- **Workforce CRUD** — `create-workforce`, `delete-workforce`.
- **Workforce internals** (libcst-backed Python edits) — `add-tool`, `remove-tool`, `add-step`, `remove-step`, `add-edge`, `remove-edge`, `set-config`, `set-param`, `set-position`.
- **Project blueprints** — `add-ui`, `add-api` (project-level singletons).
- **Reads / introspection** — `get-flow`, `get-tools`, `get-models`.
- **Python deps** — `update` (bumps `uv.lock`).
- **Execution** — `test` (runs the workforce against a prepared user-venv).

If a task changes a file under the worktree, prefer codegen over Edit/Write/Bash. Direct edits and shell scaffolding bypass the worktree write lock and the framework-aware transformers, which is how branches end up in inconsistent states.

## IMPORTANT: Always use codegen, never edit workflow.py directly

All changes to `workflow.py` (tools, steps, edges, agents, params, models) go through the **`codegen` MCP tool** (`the Timbal MCP `codegen` tool`). Do not Edit/Write `workflow.py` unless codegen failed ≥3 times with different approaches (then explain why and run `get-flow` with `format: compact` to verify).

Codegen uses libcst for syntax-preserving Python edits.

## Invocation (Timbal MCP `codegen`)

Every call:

```json
{
  "workforce": "<folder under workforce/>",
  "command": "<subcommand>",
  "args": { }
}
```

Session supplies org, project, and branch — you only pass `workforce` (no `workforce/` prefix).

`workforce` semantics by command:

- Most commands: **target** workforce folder name (required).
- **`create-workforce`**: **desired new name** (optional → auto-generated).
- **`delete-workforce`**: target name **or** manifest UUID (required).
- **`add-ui` / `add-api`**: project-level singletons — **`workforce` is ignored**.

| Pattern | `args` |
|---------|--------|
| Boolean flag | `"dry_run": true`, `"all": true`, `"no_cache": true` |
| Nested JSON | real objects — `"config": { "model": "..." }`, not stringified JSON |
| Positional packages (`update`) | `"packages": ["timbal", "pydantic"]` |
| Streams | **omit** `stream` or `false` — MCP rejects streaming on `test` |

Keys are **snake_case**; the backend maps them to CLI flags (`target_version` → `--target-version`). Omit unused keys.

Large strings (`definition`, `when`, long `config`): put the full text in the JSON string value (Timbal Composer has no `@file`).

Optional transformer preview: include `"dry_run": true` in `args` — response body is the transformed source text instead of writing.

Returns: empty string on successful writes; JSON/text payloads as documented per command; tool errors on failure.

---

### `timbal.yaml` / workspace

```yaml
fqn: "workflow.py::workflow"
```

Entry point must be Agent or Workflow; mismatched operations fail.

---

## Scaffolding (`create-workforce` / `delete-workforce`)

Both folded into the same `codegen` MCP tool.

```json
{ "command": "create-workforce", "workforce": "support-bot",
  "args": { "type": "workflow" } }
```

- `workforce` optional → auto-generated name.
- `args.type`: `"agent"` (default) or `"workflow"`.
- **Returns:** JSON `{ id, uid, name, type, path }`. Use `name` for subsequent codegen calls.

```json
{ "command": "delete-workforce", "workforce": "support-bot" }
```

- `workforce` is name **or** manifest UUID.
- Filesystem-only — no DB rows are touched (matches the legacy HTTP route).
- **Returns:** `Deleted workforce component '<name>'`.

Neither command commits — the platform commits separately when appropriate.

## Project blueprints (`add-ui` / `add-api`)

Project-level singletons (one `ui/` and one `api/` per worktree). Both go through the same `codegen` MCP tool and worktree lock. The backend invokes `timbal add ui` / `timbal add api` (same as the local CLI) to download and extract the official starter into the worktree.

```json
{ "command": "add-ui",  "args": {} }
{ "command": "add-api", "args": {} }
```

- `workforce` is **ignored** — these are project-scoped, not workforce-scoped.
- `args.force`: `false` (default) → fails fast with a `BadRequest` if `ui/` (or `api/`) already exists. `true` → removes the existing dir first, then scaffolds clean.
- **Returns:** JSON `{ "path": "ui" }` (or `"api"`).
- Does not commit.

### Reset / restart a broken scaffold

`force: true` is the supported recovery path when prior edits to `ui/` or `api/` left it in a bad state (broken Vite config, half-applied refactor, mangled package.json, etc.) and the user wants to start over from the official blueprint:

```json
{ "command": "add-ui",  "args": { "force": true } }
{ "command": "add-api", "args": { "force": true } }
```

Confirm destructive intent with the user first if their changes weren't already committed or explicitly described as throwaway — `force: true` is a **`rm -rf <ui|api>` then re-extract**.

The `timbal` CLI itself has no `--force`/`-f` flag (it prompts `(y/N)` interactively). `args.force` is a wrapper added on top: we pre-clean the dir from Rust so the subprocess never has to read stdin.

## Agent vs workflow — decide at creation

- **agent** — single Agent loop, tools + prompt. No multi-step graph.
- **workflow** — steps, `set-param`, `add-edge`. **Default here when unsure.**

Type cannot change in place: `delete-workforce` → `create-workforce` → re-run codegen sequence.

---

## Multi-step workflow recipe

Build a router → tech / general support workflow on `support-bot` (created `type: workflow`). Each call is `the Timbal MCP `codegen` tool` with the `args` shown.

1. **Inspect** — `command: "get-flow"`, `args`: `{ "format": "compact" }`.
2. **Add three Agent steps** (router + two specialists):
   ```json
   { "command": "add-step", "args": {
     "type": "Agent",
     "config": {
       "name": "support_bot",
       "model": "anthropic/claude-haiku-4-5",
       "max_tokens": 64,
       "system_prompt": "You are a support router. Classify the user query and respond with exactly one word: TECHNICAL or GENERAL."
     }
   } }
   ```
   Repeat with `tech_agent` (sonnet, 4096 max_tokens, technical specialist prompt) and `general_agent` (haiku, 2048, friendly support prompt).
3. **Wire the prompt** from router output to both specialists:
   ```json
   { "command": "set-param", "args": {
     "target": "tech_agent", "name": "prompt", "type": "map", "source": "support_bot"
   } }
   ```
   Repeat with `target: "general_agent"`.
4. **Conditional routing edges** — `when` is the lambda *as a string*:
   ```json
   { "command": "add-edge", "args": {
     "source": "support_bot", "target": "tech_agent",
     "when": "lambda: \"TECHNICAL\" in get_run_context().step_span(\"support_bot\").output.content.upper()"
   } }
   ```
   Repeat for `general_agent` with `"GENERAL"`.
5. **Verify** — `get-flow` with `format: "compact"` again.

This shape — add steps → wire params → add edges → verify — is the standard build order.

---

## Adding a tool

1. **`get-tools`** — narrow results: `args`: `{ "search": "gmail" }` or `{ "provider": "slack" }`. Response `type` → **`add-tool`** `args.type`.
2. **`add-tool`** — `args`: `{ "type": "GmailSend" }` or with `{ "type": "WebSearch", "config": { "allowed_domains": ["docs.timbal.ai"] } }`. Idempotent merge on `config`; `null` drops keys.
3. Later edits: **`set-config`** · `args`: `{ "name": "<tool_runtime_name>", "config": { ... } }`.

### KnowledgeBaseQuery

Prefer **`KnowledgeBaseQuery`** over Custom wrappers for KB access. Env supplies `TIMBAL_ORG_ID` / `TIMBAL_KB_ID` on `test` and `get-flow` when linked; omit ids unless targeting another KB.

### Triggering another workforce from a Custom tool

To have an Agent (or workflow step) **kick off a sibling workforce** — e.g. a `coordinator`
agent that runs an `invite-generator` workflow — add a `Custom` tool whose handler calls the
sibling's `/run` endpoint via the platform request helper. There is no higher-level public
`call_workforce` in Python yet; this `_request(..., service=...)` path is the mechanism the
platform itself uses.

```python
async def trigger_invite_generator(event_influencer_id: str) -> dict:
    """Run the invite-generator workflow for one assignment id."""
    from timbal.platform.utils import _request
    try:
        res = await _request(
            "POST", "run",
            json={"event_influencer_id": event_influencer_id},  # → the runnable's input
            service="invite-generator",                          # workforce FOLDER name
        )
        data = res.json()                # the OUTPUT event: {output, status, error, ...}
        if isinstance(data.get("status"), dict) and data["status"].get("code") == "error":
            return {"triggered": False, "error": data["status"].get("message")}
        return {"triggered": True, "result": data.get("output")}
    except Exception as e:                # env not wired (e.g. in `test`) → fail soft
        return {"triggered": False, "error": str(e)}
```

- **`service`** = the target workforce's folder name. It resolves to that workforce's HTTP
  server: deployed → `proj-env-{id}.deployments.timbal.ai/api/workforce/{service}/run`;
  local → `TIMBAL_START_WORKFORCE` (a `name:port` map) → `http://localhost:{port}/run`. Auth
  is forwarded from the run-context automatically. Use `path="stream"` + `_stream(...)` for SSE.
- The POST body (minus any `context`/`run_context` key) **is** the runnable's input — pass the
  same shape you'd give `codegen test`'s `input`.
- **Caveat:** `TIMBAL_START_WORKFORCE` is **not** set during `codegen test`, so the happy path
  can't be exercised there — always wrap in `try/except`, return a graceful payload, and verify
  the real call via a preview/deploy. Add the tool with `add-tool` `{ "type": "Custom", "definition": "<source>" }`.
- Source of truth: `timbal/platform/utils.py` (`_resolve_url_and_headers`), `timbal/server/http.py` (`/run`, `/stream`).

### Models

Never guess model ids. **`get-models`** with `provider` or `search`, copy **`id`** exactly into `set-config` / Agent `config`.

Anthropic: always set **`max_tokens`** with anthropic models.

---

## Discovery

### `get-tools`

No `workforce` required.

| Arg | Default | Notes |
|-----|---------|-------|
| `provider` | — | e.g. `"system"` |
| `search` | — | substring |
| `limit` | 50 | |
| `offset` | 0 | |

**Returns:** JSON — provider summary *or* `{ tools, total, limit, offset }`.

### `get-models`

No `workforce` required.

| Arg | Default | Notes |
|-----|---------|-------|
| `provider` | — | |
| `search` | — | |
| `limit` | 50 | |
| `offset` | 0 | |

**Returns:** JSON — provider summary *or* `{ models, total, limit, offset }`. Use each model's `id`.

---

## Writes (transformers)

**Returns:** empty string when applied; with `dry_run: true` in `args`, full source text; errors via tool error.

### `add-tool`

Requires Agent entry or Workflow + optional `step`.

| Arg | Required | Notes |
|-----|----------|-------|
| `type` | yes | from `get-tools` or `Custom` |
| `definition` | Custom | Python source string |
| `name` | no | runtime override |
| `config` | no | constructor kwargs object |
| `step` | no | workflow step name |

### `remove-tool`

`args`: `{ "name": "..." }` · optional `step`.

### `set-config`

No `name` → entry Agent/step config. `name` → tool or step by runtime name. Valid Agent keys: `name`, `description`, `model`, `system_prompt`, `max_iter`, `max_tokens`, `temperature`, `base_url`, `api_key`, `model_params`, `skills_path`. Pass `null` to drop a key.

Tool config is validated against the tool's schema. Configurable framework tools today: `WebSearch`, `CalaSearch`, `Tool` (custom).

#### Extended thinking (`model_params.thinking`)

| Model | Modes | `budget_tokens` |
|---|---|---|
| `claude-opus-4-6` | `adaptive` only | not accepted |
| `claude-sonnet-4-6` | `enabled` or `adaptive` | required for `enabled` |
| `claude-opus-4-5` / `4-1` / `4` | `enabled` | required |
| `claude-sonnet-4-5` / `4` | `enabled` | required |
| `claude-haiku-4-5` | `enabled` | required |

`budget_tokens` must be < `max_tokens`. Example:

```json
{ "command": "set-config", "args": {
  "config": {
    "model": "anthropic/claude-sonnet-4-6",
    "max_tokens": 16000,
    "model_params": { "thinking": { "type": "enabled", "budget_tokens": 10000 } }
  }
} }
```

### `add-step` / `remove-step`

Workflow only. Agent steps need `config.name` plus model fields. **`metadata` not in add-step** — use `set-position` after.

### `set-param`

`args`: `target`, `name`, `type` (`"map"` or `"value"`), plus `source` for map, `key` optional, `value` for value mode (JSON literal as a parsed value; `null` to remove).

Key path syntax — numeric segments → index, string segments → attribute:

| `key` | Generated Python |
|---|---|
| `output.cleaned` | `.output.cleaned` |
| `output.0.items` | `.output[0].items` |
| `output.0.data.name.2` | `.output[0].data.name[2]` |

Under the hood `map` generates `lambda: get_run_context().step_span("<source>").output...`.

### `add-edge` / `remove-edge`

`source`, `target`; optional `when` string for conditional edges.

### `set-position`

`x`, `y`; optional `name` for workflow nodes.

---

## Read-only

### `get-flow`

`args`: `{ "format": "compact" }` **default mindset** — token-efficient text. `format` omitted or `"json"` → ReactFlow-style JSON.

**Returns:** compact text or JSON string (`nodes`, `edges`, param wiring metadata).

### `test`

`args`: `{ "input": { ... } }`, optional `context` object. No streaming.

**Returns:** final output line as JSON string if parseable, else text.

---

## `update` (Rust path)

Bumps `uv.lock`; optional `pyproject.toml` floors. Same MCP shape; **`command`: `"update"`**.

| Arg | Notes |
|-----|-------|
| `packages` | array; omit when `all_deps` |
| `all_deps` | bool; mutually exclusive with packages + `target_version` |
| `target_version` | single package only |
| `update_floor` | bool |
| `dry_run` | bool — preview |

**Returns:** JSON `{ requested, all_deps, changed, pyproject_updated, lock_path, dry_run, warning }`. `changed[].old` is `null` for first-time lock generation. Idempotent — re-running with no upstream movement returns `changed: []`.

**Edge cases:**
- Package not in `[project].dependencies` → 400 with the offending pyproject path.
- `target_version` doesn't exist on the index → `uv lock` fails, `pyproject.toml` is restored byte-identical (no half-edited state).
- `[tool.uv.sources.<pkg>] = { git = "...", rev = "<sha>" }` → upgrade is a **no-op** (uv won't move a pinned rev). `warning` tells you. Edit the rev manually for a bump.
- `branch =` / `tag =` sources → uv re-resolves to whatever those refs currently point at; report shows the new resolved revision.

---

## Automatic behaviors

Topological reorder on `add-edge` / `set-param` map. Bare functions auto-wrap for `set-config` / `set-position`. `add-edge`, `remove-edge`, `set-param` accept Python id or runtime `name`. `remove-step` cleans references and dead code.

## Properties

Idempotent ops; pipeline parses FQN → CST transform → ruff → write (or `dry_run` text). Failures return tool errors for missing yaml, type mismatch, bad config, or invalid JSON.
