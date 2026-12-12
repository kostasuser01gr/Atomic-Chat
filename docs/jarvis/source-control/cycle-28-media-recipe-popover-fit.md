# Cycle 28: fit media recipe popovers to their available space

Primary source: [Floating UI size middleware (MIT)](https://github.com/floating-ui/floating-ui/blob/c3042f1f37d96dfadff1d8894daa31e120d89ed4/packages/core/src/middleware/size.ts).
The size middleware pattern constrains a floating panel to the space around
its anchor. This implementation uses the existing
[Radix Popover sizing variables](https://www.radix-ui.com/primitives/docs/components/popover#constrain-the-content-size)
and no new dependencies. Only image and video recipe panels opt in.
Tall content scrolls inside the floating panel; focus handling, status,
copy and restore actions are unchanged.

The regression verifies sizing classes on the real popover component.
The browser layout and Vitest checks remain unrun under the GitHub-only
boundary and existing workflows.
