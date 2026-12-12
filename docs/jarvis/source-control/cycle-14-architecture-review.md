# Cycle 14: project architecture review

Inspired by [Archify](https://github.com/tt-a1i/archify/tree/e49d268e89f10970039b2e14975a2da39720fa73) (Apache-2.0);
the Atomic implementation is independent and uses no upstream package.

Open a project, expand **Architecture review**, and paste a version 1 JSON spec:

```json
{
  "version": 1,
  "nodes": [
    { "id": "browser", "label": "Browser" },
    { "id": "api", "label": "API" },
    { "id": "storage", "label": "Storage" }
  ],
  "declared": [{ "from": "browser", "to": "api" }],
  "observed": [{ "from": "api", "to": "storage", "file": "src/handler.ts", "line": 8 }]
}
```

The example shows one missed connection and one declared connection without
supplied evidence. Select a component to filter all three views. This is a
client-side comparison of supplied evidence, not code discovery. File references
are inert text; the panel does not fetch files, follow URLs, save the input,
or expose project content. Changing the input invalidates the previous result;
switching projects remounts the review panel.

Not implemented in this slice: automatic repository scanning, file navigation,
graph layout, standalone interactive HTML export, or real browser validation.
