# Cycle 42: trustworthy image generation progress

Reference: Magic UI [Circular Progress Bar](https://magicui.design/docs/components/animated-circular-progress-bar) and its explicit value/range API (MIT, [pinned source](https://github.com/magicuidesign/magicui/tree/56da040f33c58a697d7c39bff9ea1d5eb50646d3)).

Atomic Chat keeps its native linear meter. It displays measured progress only for a valid backend fraction, never fabricates zero while waiting, and reserves 100% for an explicit complete fraction. While stopping or without a usable estimate, the existing localized live status remains visible and announced. The existing indicator respects reduced motion. No Magic UI dependency, circular animation, workflow, or backend change.
