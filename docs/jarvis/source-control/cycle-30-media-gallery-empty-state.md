# Cycle 30 — Media gallery empty-state structure

Source: [shadcn/ui Empty composition](https://github.com/shadcn-ui/ui/blob/c666d3cf934de461faf5ebfb24717cf06ab3bbd5/apps/v4/content/docs/components/radix/empty.mdx), MIT. Applied as a design pattern; no source code, assets, packages or runtime dependencies imported.

The existing shared image, video and audio gallery empty state now uses a named region with a real heading and linked description. Media marks are decorative. The existing model action stays separate and available only when the caller provides it. Mounting the panel does not open the model picker or begin a download.

The Vitest coverage checks each modality, distinct labels for multiple instances and optional model-picker behavior. Runtime execution is pending.
