---
name: timbal-query-kb
description: Query the project's Timbal knowledge base with schema-first SQL or hybrid search.
---

# Query Timbal knowledge base

1. Ensure project context is set (`set_project_context` if needed).
2. Load the **`timbal-knowledge-base`** skill.
3. Call **`get_knowledge_base_schema`** to inspect available tables.
4. If no KB is linked, provision one (`list_knowledge_bases` → create/link).
5. Execute the user's query via **`query_knowledge_base`**:

```json
{
  "sql": "<SQL or search function>",
  "params": []
}
```

For semantic search, prefer `hybrid_search('table', $1, $2, k=10)` with the query repeated in both params.

6. Present results clearly; suggest `import_kb_table` or `add_kb_file` if data is missing.
