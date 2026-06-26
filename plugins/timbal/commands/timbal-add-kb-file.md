---
name: timbal-add-kb-file
description: Add a document to the Timbal knowledge base for semantic/keyword search (RAG ingest).
---

# Add file to Timbal knowledge base

1. Ensure project context is set (`set_project_context` if needed).
2. Load the **`timbal-knowledge-base`** skill.
3. Confirm a KB is linked; if not, create and link one first.
4. Determine the file source:
   - Staged path from an attached file → use `path`
   - Remote URL → use `url`
5. Call **`add_kb_file`**:

```json
{
  "path": "<absolute path to staged file>",
  "directory": "optional/subfolder",
  "parse": true
}
```

6. Report the returned file row (`id`, `name`, `parse_state`).
7. If `parse_state` is `pending`, note that search will be available after processing completes.

For tabular data (CSV, Excel analytics), use **`import_kb_table`** instead.
