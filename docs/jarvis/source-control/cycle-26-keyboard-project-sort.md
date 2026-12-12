# Cycle 26: keyboard project sorting in the sidebar

Sources: [dnd-kit README (MIT)](https://github.com/clauderic/dnd-kit/blob/b2804db3368f775117b0228c315606be47b78653/README.md)
and [legacy sortable documentation](https://dndkit.com/legacy/presets/sortable/overview/).
The pinned chats in Atomic already use the sortable coordinate getter.
Project rows now use the same coordinate getter, so the existing keyboard drag
targets adjacent project rows instead of using generic pixel steps. The
reorder grip identifies the project and becomes visible on keyboard focus.
Pointer behavior, project persistence and dependencies are unchanged.

The UI regression covers named, focusable controls. Browser keyboard drag
and Vitest remain unrun under the GitHub-only boundary and existing workflows.
