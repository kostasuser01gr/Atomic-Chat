# Cycle 32 — Gallery position announcements

Source: [Embla Carousel Accessibility](https://github.com/davidjerleke/embla-carousel/blob/0423b61463dd6f095d7aca810a49bbf194d6c291/website/src/content/v9/pages/plugins/accessibility.mdx), MIT. Adapted its live-region pattern without importing a package, source code, or assets.

The current image and video viewers keep a polite status region mounted across selection changes. It announces the current one-based position among loaded items using the same ordered store array as Previous/Next. It does not claim that unloaded pages are navigable. A missing selection does not produce a fake position. Playback, keyboard bindings, and selection are unchanged.

English and French wording were added; other locales use the existing translation fallback. The focused Vitest cases assert that keyboard selection updates the same status element in both viewers. They have not been executed.
