---
name: timbal-getting-started
description: "Timbal MCP onboarding — authenticate, set project context (whoami, set_project_context, get_project), and debug previews with get_preview_logs. Load FIRST when starting work on a Timbal project or when MCP tools fail with 'No project context set'."
---

# Timbal Getting Started

## Prerequisites

1. Install the Timbal Cursor plugin (MCP server wired in `mcp.json`).
2. Authenticate when Cursor prompts (OAuth via Timbal's `.well-known/oauth-protected-resource`).
3. Confirm the Timbal MCP server shows as connected in **Settings → MCP**.

## Step 1: Verify authentication

Call the **`whoami`** MCP tool. Returns JSON with `user_id`, `access_level`, etc.

If auth fails, reconnect the MCP server and complete OAuth.

## Step 2: Set project context

Most Timbal MCP tools require project context. Call **`set_project_context`** once per session:

```json
{ "project_ref": "<reference>" }
```

**`project_ref`** can be any of:

| Format | Example |
|--------|---------|
| GitHub HTTPS | `https://github.com/acme/my-agent.git` |
| GitHub SSH | `git@github.com:acme/my-agent.git` |
| Timbal git URL | `https://api.timbal.ai/orgs/42/projects/123/git` |
| Worktree path | `/mnt/efs/timbal/orgs/1/projects/255/main` |
| Project ID | `255` |

**Resolution order for the agent:**

1. Run `git remote get-url origin` → pass result as `project_ref`.
2. If that fails, run `pwd` → pass working directory.
3. Last resort: ask the user for their Timbal project ID.

On success, the tool returns org name/id, project name/id, and branch (`rev`).

## Step 3: Inspect the project

Call **`get_project`** (no extra params). Returns project metadata including workforce items, settings, and linked KB info.

Use this to understand what workforces exist before calling `codegen`.

## Step 4: Choose your workflow

| Goal | Next steps |
|------|------------|
| Edit workforce / workflow | Load **`timbal-codegen`** skill → use `codegen` tool |
| Query or ingest KB data | Load **`timbal-knowledge-base`** skill |
| Write API routes | Load **`timbal-api`** skill |
| Debug preview crash | Use **`get_preview_logs`** (see below) |

## Debugging previews

When a Timbal preview fails to start or misbehaves:

```json
{
  "component": "api",
  "tail": 200
}
```

- **`component`**: `"api"` (backend) or `"ui"` (frontend) — required.
- **`tail`**: lines from end of log (default 200, max 10000).

Response is plain text ending with `[truncated=true|false]`. Logs disappear when the preview exits — inspect while it is running.

Requires project context with a `rev` (branch). In Timbal Composer this is automatic; locally, use a worktree path that includes the branch segment.

## Common errors

| Error | Fix |
|-------|-----|
| `No project context set` | Call `set_project_context` first |
| `No rev (branch) in session context` | Pass a worktree path with branch, or ensure compose headers |
| `No knowledge base linked` | `list_knowledge_bases` → create/link KB |
| OAuth / 401 | Re-authenticate MCP server |

## Tool ordering cheat sheet

```
whoami → set_project_context → get_project
                              → codegen (workforce edits)
                              → get_knowledge_base_schema → query_knowledge_base
                              → import_kb_table / add_kb_file
                              → get_preview_logs (debug)
```
