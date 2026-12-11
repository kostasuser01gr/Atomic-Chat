---
date: 2026-12-11
title: "Show Agent engineering receipts separately from model output"
---

# 2026-12-11 — Show Agent engineering receipts separately from model output

- **Context:** A project task can populate the existing Agent composer. The chat transcript contains the actual Pi tool receipts, but the model's prose can claim completion without a matching edit, test or diff.
- **Decision:** Add a read-only review of the most recent turn's structured edit, supported test-command and fixed tracked-diff receipts. A second explicit action can stage a review prompt but cannot send it or replace an existing draft. Run policies, workspaces, model selection, and approval handling are unchanged.
- **Consequences:** Tool completion is not acceptance. Missing, error and shortened output remain visible as such. Arbitrary Bash and prose are not classified as results. The fixed tracked diff is relative to HEAD and excludes untracked files. It does not stage, commit, push or deploy. This view is not added to protected projects.
- **Owner:** team.
- **Links:** `web-app/src/lib/pi/engineering-review.ts`, `web-app/src/containers/AgentEngineeringReview.tsx`, `web-app/src/routes/agent/$threadId.tsx`.
