# Cycle 40: keyboard search interactions

[Storybook interaction testing](https://storybook.js.org/docs/writing-tests/interaction-testing) uses named initial states, then drives real user interactions and asserts their outcomes. Reference: [Storybook bc7d455](https://github.com/storybookjs/storybook/tree/bc7d455d2121a96594db31a73c950554725c711e) (MIT).

Applied the pattern to the existing Atomic Chat search dialog using the repository's existing Vitest and Testing Library dependencies. Editing a query resets the keyboard selection even if the new query returns the same number of items. An empty result set does not modify the selection or navigate; an IME composition confirmation does not open a result. The search field has a localized accessible name. No Storybook runtime, separate UI, or workflow is introduced.
