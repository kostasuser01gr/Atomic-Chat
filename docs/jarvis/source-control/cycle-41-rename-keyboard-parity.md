# Cycle 41: chat rename keyboard parity

References: [Playwright user-facing locators](https://playwright.dev/docs/locators), [keyboard actions](https://playwright.dev/docs/input), and [pinned Apache-2.0 source](https://github.com/microsoft/playwright/tree/dcbcc870499b8c4f05da35d9a52cc9c930cc5b7a).

The existing Atomic Chat rename dialog shares one condition and save action for the Rename button and the Enter key. Blank and whitespace-equivalent current titles leave the dialog open; confirming an IME candidate does not rename. A changed title is trimmed consistently in the callback and toast. The existing Vitest Chromium/Playwright suite models user-visible locators and keyboard actions without changes to dependencies, workflows or deployment. Browser cases are written; they are not certified as executed in this cycle.
