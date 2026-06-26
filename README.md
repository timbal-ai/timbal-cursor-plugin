# Timbal plugins for Cursor

A [Cursor plugin marketplace](https://cursor.com/marketplace) for [Timbal](https://timbal.ai). It ships one plugin, **timbal**, which connects Cursor to the hosted Timbal MCP server and teaches the agent how to use it.

## Plugins

- **timbal** — Build AI applications on Timbal: knowledge bases, workforce codegen, project management, and preview debugging, all from Cursor.

## Install

1. Add this marketplace in Cursor, or install from the [Cursor marketplace](https://cursor.com/marketplace) when published.
2. Enable the **Timbal** plugin.
3. The first Timbal MCP tool call opens a browser to sign in to your Timbal account (OAuth).

See [plugins/timbal/README.md](plugins/timbal/README.md) for commands, skills, MCP tools, and the raw MCP config.

## Layout

```
.cursor-plugin/marketplace.json   marketplace index
plugins/timbal/                    the plugin
scripts/validate-template.mjs    structure check
```

## Develop

After changing the plugin, validate the structure:

```bash
node scripts/validate-template.mjs
```

To add another plugin, create `plugins/<name>/.cursor-plugin/plugin.json` and add an entry to `.cursor-plugin/marketplace.json`.

## Submit

Open-source plugins are reviewed at [cursor.com/marketplace/publish](https://cursor.com/marketplace/publish).

## Links

- Timbal: https://timbal.ai
- Timbal docs: https://docs.timbal.ai
