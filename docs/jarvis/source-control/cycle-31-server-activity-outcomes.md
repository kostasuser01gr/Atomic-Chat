# Cycle 31 — Server Activity outcome comparison

Source: [Recharts keyboard and screen-reader accessibility](https://github.com/recharts/recharts/blob/d46256531309a20da04bb90db276ad386dac4ba8/storybook/stories/API/Accessibility.mdx), MIT. Adapted the principle of exposing the same chart values to keyboard and assistive-technology users; no Recharts code, assets, or dependency added.

Server → Activity displays an expandable finished-outcome breakdown under its existing live tiles. The native disclosure is keyboard-operable. The stacked bar has a visible label and exact count for each outcome; the bar and legend swatches are decorative for assistive technology. Counts reuse the existing recent-window statistics, with in-flight requests outside the denominator and no comparison shown when nothing finished. No new logs, collection, or storage.

Vitest coverage for mixed, one-sided and empty outcomes was authored; runtime execution remains pending.
