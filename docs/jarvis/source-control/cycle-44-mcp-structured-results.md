# Cycle 44: MCP structured results in chat

Reference: [MCP Python SDK structured output](https://github.com/modelcontextprotocol/python-sdk/blob/51a5962b1e246802a2cca54e8fdf81799c2a30fb/docs/servers/structured-output.md), MIT. Pattern: keep the readable content and the typed result separate.

The existing content-array renderer in the chat tool card keeps the original text/images. If the MCP envelope includes an object-shaped `structuredContent`, a collapsed disclosure shows it as inert text only when expanded. It preserves zero and false and supports an empty text channel. An oversized or non-serializable preview shows a status without hiding the legacy content. This does not claim that a connector preserves the envelope, that its payload matches its schema, or that its fields are trustworthy. No server, SDK dependency, permission, tool call, storage, deployment or workflow is introduced.

Tests added in `web-app/src/components/ai-elements/tools/tool-output.test.tsx`: dual channels, empty content and legacy rendering, oversized preview. Runtime not run: no suitable existing workflow on main.
