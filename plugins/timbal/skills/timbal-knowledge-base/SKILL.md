---
name: timbal-knowledge-base
description: "Timbal K2 knowledge base MCP tools — schema, SQL/hybrid search, create/link KBs, import_kb_table vs add_kb_file, list/delete files. Load when querying KBs, ingesting data, vector/FTS search, or KB provisioning."
---

# Timbal Knowledge Base (K2)

## Prerequisites

1. **`set_project_context`** must be called (or auto-set via compose headers).
2. Project must have a linked KB (`Projects.kb_id`). If not, provision one (see below).

## Tool overview

| Tool | Purpose |
|------|---------|
| `get_knowledge_base_schema` | DDL for tables, columns, indexes |
| `query_knowledge_base` | DuckDB SQL + search functions |
| `list_knowledge_bases` | List org KBs (paginated) |
| `create_knowledge_base` | Create empty K2 KB |
| `link_knowledge_base_to_project` | Attach KB to current project |
| `import_kb_table` | Tabular ingest → DuckDB tables |
| `add_kb_file` | Document ingest → RAG pipeline |
| `list_kb_files` | List RAG documents (not SQL tables) |
| `delete_kb_file` | Soft-delete a KB file |

## Standard query flow

1. **`get_knowledge_base_schema`** — understand tables before writing SQL.
2. **`query_knowledge_base`** — execute queries.

```json
{
  "sql": "SELECT * FROM hybrid_search('Documents', $1, $2, k=10)",
  "params": ["search query", "search query"]
}
```

### Search functions

| Function | Use case |
|----------|----------|
| `vector_search('table', $1, k=N)` | Semantic similarity |
| `fts_search('table', $1, k=N)` | Full-text BM25 |
| `hybrid_search('table', $1, $2, k=N)` | Combined vector + text |

- Use named `k=` syntax (e.g. `k=10`), not bare positional integers.
- String params in search positions are auto-embedded into vectors.
- Multiple statements allowed (semicolon-separated); only the last result is returned.

### DuckDB extensions

Pre-loaded: `lance` (vector/FTS), `excel`, `icu`, `json`. External access is locked down — `INSTALL`/`LOAD`/`ATTACH` will fail. Contact admin for additional extensions.

## Tabular vs document ingest

### `import_kb_table` — structured analytics

Use when the user wants to **query** data (totals, filters, joins, charts).

**Formats:** csv, tsv, parquet, json, jsonl, ndjson, xlsx (not `.xls`).

```json
{
  "path": "/path/to/staged/file.csv",
  "table_name": "sales",
  "mode": "create"
}
```

Or fetch remotely:

```json
{
  "url": "https://example.com/data.csv",
  "table_name": "sales",
  "mode": "replace"
}
```

- **`mode`**: `create` (default), `replace`, `append`.
- Provide exactly one of `path` or `url`.
- 500MB cap for table ingest.
- Multi-sheet xlsx → one table per sheet (`<table_name>_<sheet>`).

### `add_kb_file` — document RAG

Use when the user wants **semantic/keyword search** over content (PDFs, manuals, transcripts).

```json
{
  "path": "/path/to/staged/manual.pdf",
  "directory": "docs/2026",
  "metadata": { "source": "user-upload" },
  "parse": true
}
```

- 100MB cap.
- **`parse`**: override KB auto-processing (`true`/`false`/omit).
- Returns `parse_state`: `pending`, `success`, `failed`, `skipped`.

After ingest, query via `vector_search`, `fts_search`, or `hybrid_search` in `query_knowledge_base`.

## Provision a knowledge base

When no KB is linked:

```
list_knowledge_bases
  → pick existing kb_id → link_knowledge_base_to_project
  OR
create_knowledge_base → link_knowledge_base_to_project
```

```json
{ "name": "My KB" }
```

`create_knowledge_base` does not auto-link — always follow with `link_knowledge_base_to_project`:

```json
{ "kb_id": 42 }
```

## List and delete files

### `list_kb_files`

Lists RAG documents (from `add_kb_file`), **not** DuckDB tables from `import_kb_table`.

```json
{
  "directory": "contracts/2026",
  "q": "invoice",
  "page_token": null
}
```

- Omit `directory` to list all files (paginated).
- `q` triggers recursive name search.

### `delete_kb_file`

**Irreversible** — confirm with user first.

```json
{ "file_id": "12345" }
```

For tabular tables, use `DROP TABLE` via `query_knowledge_base` instead.

## Drop tabular tables

Tables from `import_kb_table` appear in `get_knowledge_base_schema`, not `list_kb_files`:

```json
{
  "sql": "DROP TABLE IF EXISTS sales"
}
```

## Decision tree

```
User wants to analyze spreadsheet/CSV data?
  YES → import_kb_table → query_knowledge_base (SQL)
  NO  → User wants to search document content?
    YES → add_kb_file → query_knowledge_base (vector/fts/hybrid)
    NO  → get_knowledge_base_schema → query_knowledge_base
```
