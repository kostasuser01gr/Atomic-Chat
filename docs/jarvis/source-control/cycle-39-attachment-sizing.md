# Cycle 39: Fit attachment chips to their actual chat column

Source: [Tailwind CSS max-width utilities](https://tailwindcss.com/docs/max-width), with [pinned utility tests](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/packages/tailwindcss/src/utilities.test.ts) and [MIT license](https://github.com/tailwindlabs/tailwindcss/blob/4a74dde2ee972de7f58548ac6f8b626ffc19f002/LICENSE).

The existing shared attachment chip keeps its 220 px preferred width but is capped at the available parent width, including when a split panel narrows the chat on a wide screen. The text can shrink without changing the accessible filename or the actions. This applies to existing composer and sent-message surfaces without new configuration or dependencies.

The browser-layout regression uses the existing Vitest Chromium setup to check narrow and wide columns, long names and the open/remove controls. Runtime execution is tracked separately.
