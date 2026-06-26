---
name: timbal-preview-logs
description: Fetch Timbal preview dev server logs to diagnose startup or runtime errors.
---

# Timbal preview logs

1. Ensure project context is set with a branch (`set_project_context` from a worktree path if needed).
2. Ask which component to inspect if unclear: `api` (backend) or `ui` (frontend).
3. Call **`get_preview_logs`**:

```json
{
  "component": "api",
  "tail": 200
}
```

4. Analyze the log output for errors, missing env vars, port conflicts, or build failures.
5. Suggest fixes based on findings. Note: logs disappear when the preview exits.
