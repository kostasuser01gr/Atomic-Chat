# Cycle 22: Manual text contrast precheck

Sources: the [axe-core accessibility rules reference](https://github.com/dequelabs/axe-core/tree/6890d81f92f698fd384f967827ac65a9413af196/doc) and [WCAG 2.2 contrast minimum](https://www.w3.org/TR/WCAG22/#contrast-minimum). Original implementation; no dependency or upstream code copied.

Settings → Interface has an optional read-only check for an explicitly provided pair of opaque sRGB hex colors. It computes relative luminance and uses unrounded ratios to determine the 4.5:1 normal and 3:1 large-text thresholds. It does not read computed styles, inspect the DOM, support blending or gradients, change theme values, send data, or certify an entire application.

Vitest fixtures cover maximum and equal contrast, close boundaries, symmetry, and invalid or translucent inputs. Full axe browser integration remains out of scope for this cycle.
