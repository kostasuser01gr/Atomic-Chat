# Cycle 29 — Hub search icon accessibility

Source: [Lucide React accessibility guide](https://github.com/lucide-icons/lucide/blob/bc3f40176b3c9a1a1a926652a1c4de414d8d6356/docs/guide/react/advanced/accessibility.md), pinned at `bc3f40176b3c9a1a1a926652a1c4de414d8d6356`. Lucide is ISC, with listed Feather-derived icons under MIT. This change uses the design guidance only, with no imported code, assets, or dependencies.

The existing Atomic Chat Hub keeps its magnifier, loading spinner and clear glyph visual only. The clear action retains its localized accessible name and returns focus to the input. A continuously mounted, visually hidden status region exposes the existing localized loading label while the busy prop is set, without altering search behavior, queries, or results.

Vitest coverage checks the status transition, focus preservation, decorative SVGs and the clear action. Runtime execution requires an eligible verification path and is not represented by this source commit.
