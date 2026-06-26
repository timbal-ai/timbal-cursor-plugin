#!/usr/bin/env node
/**
 * preToolUse hook: warn when the agent tries to directly edit workflow.py or timbal.yaml.
 * Prefer the Timbal MCP codegen tool instead.
 */

import { readFileSync } from "node:fs";

const GUARDED = /(?:^|[/\\])workflow\.py$|(?:^|[/\\])timbal\.yaml$/i;

function readStdin() {
  try {
    return readFileSync(0, "utf8");
  } catch {
    return "";
  }
}

function extractPath(input) {
  if (!input || typeof input !== "object") {
    return null;
  }

  const candidates = [
    input.path,
    input.file_path,
    input.filePath,
    input.target_notebook,
  ];

  for (const value of candidates) {
    if (typeof value === "string" && value.length > 0) {
      return value;
    }
  }

  if (input.arguments && typeof input.arguments === "object") {
    return extractPath(input.arguments);
  }

  if (input.updated_input && typeof input.updated_input === "object") {
    return extractPath(input.updated_input);
  }

  return null;
}

function allow() {
  console.log(JSON.stringify({ permission: "allow" }));
  process.exit(0);
}

function ask(path) {
  console.log(
    JSON.stringify({
      permission: "ask",
      user_message: `Direct edit of ${path} is discouraged. Timbal workforce changes should go through the codegen MCP tool.`,
      agent_message:
        "Stop. Do not edit workflow.py or timbal.yaml directly. Load the timbal-codegen skill and use the Timbal MCP codegen tool (get-flow, add-tool, add-step, set-config, etc.) instead. Only fall back to direct edits if codegen failed 3+ times with different approaches.",
    }),
  );
  process.exit(0);
}

const raw = readStdin();
if (!raw.trim()) {
  allow();
}

let payload;
try {
  payload = JSON.parse(raw);
} catch {
  allow();
}

const toolName = payload.tool_name ?? payload.toolName ?? payload.name ?? "";
const writeTools = /^(Write|StrReplace|EditNotebook|ApplyPatch|search_replace)$/i;

if (!writeTools.test(toolName)) {
  allow();
}

const filePath = extractPath(payload.tool_input ?? payload.input ?? payload);
if (!filePath || !GUARDED.test(filePath)) {
  allow();
}

ask(filePath);
