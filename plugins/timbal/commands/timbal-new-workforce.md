---
name: timbal-new-workforce
description: Scaffold a new Timbal workforce (agent or workflow) via the codegen MCP tool.
---

# New Timbal workforce

1. Ensure project context is set (`set_project_context` if needed).
2. Load the **`timbal-codegen`** skill.
3. Ask the user for workforce name and type (`agent` or `workflow`; default `workflow`).
4. Call the Timbal MCP **`codegen`** tool:

```json
{
  "command": "create-workforce",
  "workforce": "<name>",
  "args": { "type": "workflow" }
}
```

5. Report the returned `{ id, uid, name, type, path }`.
6. Offer to build the initial flow (`get-flow` → add steps/tools → verify).
