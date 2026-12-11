---
date: 2026-12-11
title: "Discover public sources only on an explicit search"
---

# 2026-12-11 — Discover public sources only on an explicit search

- **Context:** The Project Source Inbox accepted links and pasted metadata but could not discover public catalog entries itself.
- **Decision:** Perform three standalone, unauthenticated, capped requests (GitHub repositories and Hugging Face models and Spaces) only when someone submits a public search in an ordinary project. Accept catalog JSON only, drop redirects, omit credentials and referrers, and build listing links from validated owner/name identifiers rather than following provider URLs. Stage a single explicit result into the existing form without replacing a draft. Saving still requires an acceptance criterion.
- **Consequences:** No background requests, inference, billing setup, or downloads. Queries are visible to the named providers; do not enter private text. Listings and licenses are provider metadata, not content verification or model acceptance. Public rate limits and browser network restrictions can leave partial results.
- **Owner:** team.
- **Links:** [GitHub REST search](https://docs.github.com/en/rest/search/search), [Hugging Face Hub API](https://huggingface.co/docs/huggingface_hub/package_reference/hf_api).
