# Timbal for Cursor

Build AI applications on [Timbal](https://timbal.ai) without leaving Cursor. The plugin wires Cursor to the hosted Timbal MCP server, then adds rules, skills, commands, and hooks so the agent knows how to use it.

Timbal provides knowledge bases (vector/FTS/hybrid search), multi-step workforce workflows, UI/API scaffolds, and live previews. This plugin lets Cursor drive those capabilities through MCP.

## What you get

- **MCP connection** to `https://api.timbal.ai/mcp`. On first use, Cursor opens a browser to sign in to your Timbal account (OAuth via RFC 9728). No keys to paste in normal use.
- **Skills** the agent reaches for on its own:
  - `timbal-getting-started` — set project context, inspect project, debug previews
  - `timbal-codegen` — workforce CRUD, workflow edits, UI/API scaffolds, tests
  - `timbal-knowledge-base` — schema, SQL queries, ingest, vector search
  - `timbal-api` — Elysia + SDK runtime patterns for deployed apps
- **Commands** you can run directly: `/timbal-new-workforce`, `/timbal-query-kb`, `/timbal-add-kb-file`, `/timbal-preview-logs`.
- **Rules** that enforce context-first ordering, codegen over direct `workflow.py` edits, and runtime conventions (`uv` / `bun`).
- **Hook** that warns when the agent tries to edit `workflow.py` or `timbal.yaml` directly.

## Install

Add the [timbal-cursor-plugin](https://github.com/timbal-ai/timbal-cursor-plugin) marketplace in Cursor, then enable the **Timbal** plugin. The first call to a Timbal tool triggers sign-in.

If you only want the raw connection without skills and commands, add the server to your Cursor MCP config:

```json
{
  "mcpServers": {
    "timbal": {
      "url": "https://api.timbal.ai/mcp"
    }
  }
}
```

For a dev or self-hosted API, change the URL (e.g. `https://api.dev.timbal.ai/mcp`).

Then authenticate from Cursor's MCP settings or with:

```bash
cursor-agent mcp login timbal
```

## Sign in

Cursor handles authentication through its MCP login flow. The first time you call a Timbal tool you will be prompted to sign in; tokens are stored by Cursor.

If you do not already have a Timbal account, sign up at [timbal.ai](https://timbal.ai).

## MCP tools exposed

- `whoami` — current authenticated user
- `set_project_context` — bind org/project for the session (git remote, worktree path, or project ID)
- `get_project` — project metadata and workforce items
- `codegen` — modify workforce, scaffolds, deps, and test runs on the current branch
- `get_knowledge_base_schema` — DDL for linked KB tables
- `query_knowledge_base` — DuckDB SQL, vector/FTS/hybrid search
- `list_knowledge_bases` — list org KBs
- `create_knowledge_base` — create empty K2 KB
- `link_knowledge_base_to_project` — attach KB to project
- `import_kb_table` — ingest tabular data as DuckDB tables
- `add_kb_file` — ingest documents for RAG search
- `list_kb_files` — list RAG documents in KB
- `delete_kb_file` — remove a KB file (irreversible)
- `get_preview_logs` — tail preview dev server logs

## Using it

Start a new workforce:

```
/timbal-new-workforce support-bot as a workflow that routes technical vs general queries
```

Query a knowledge base:

```
/timbal-query-kb show me the top 10 rows from the sales table
```

Add a document for search:

```
/timbal-add-kb-file ingest this PDF into the knowledge base under docs/manuals
```

Debug a preview:

```
/timbal-preview-logs check why the API preview failed to start
```

## Example prompts

- "Set project context from my git remote, then show me the workforce items."
- "Add a WebSearch tool to the support-bot workflow and test it with a sample query."
- "Import this CSV as a DuckDB table and run a group-by on category."
- "Get the last 200 lines of the UI preview log."

## Verifying the install

After installing and signing in:

```bash
cursor-agent mcp list
cursor-agent mcp list-tools timbal
```

The `timbal` MCP server should appear as enabled and authenticated, with the 14 tools listed above.

From the agent, try: "Call whoami, then set project context from git remote get-url origin, then get_project."

## A few things worth knowing

- Call **`set_project_context`** before any project-specific tool. Try `git remote get-url origin` first, then `pwd`.
- Call **`get_knowledge_base_schema`** before **`query_knowledge_base`**.
- Use **`import_kb_table`** for structured analytics; **`add_kb_file`** for document search.
- Never hand-edit **`workflow.py`** — use the **`codegen`** tool (load the `timbal-codegen` skill first).
- MCP tools are for build-time agent use; the user's deployed app uses **`@timbal-ai/timbal-sdk`** at runtime.

## Configuration

The plugin points Cursor at the hosted Timbal MCP server:

```json
{
  "mcpServers": {
    "timbal": {
      "url": "https://api.timbal.ai/mcp"
    }
  }
}
```

No further configuration is required for production.

## Links

- Timbal: https://timbal.ai
- Timbal docs: https://docs.timbal.ai
- Plugin repo: https://github.com/timbal-ai/timbal-cursor-plugin
- Marketplace submission: https://cursor.com/marketplace/publish
