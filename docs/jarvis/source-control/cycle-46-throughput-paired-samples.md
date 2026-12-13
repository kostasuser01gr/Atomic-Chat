# Cycle 46: Preserve missing timing in server throughput

Primary reference: [smolagents monitoring](https://github.com/huggingface/smolagents/blob/cc4678498680a31d22755137c40b4d62e78c2ff1/src/smolagents/monitoring.py) (Apache-2.0) treats step token counts and timing as separate measurements, and timing can be unavailable. Atomic uses its own aggregation over the existing in-memory request feed. It does not import the runtime or enable agent execution.

Total completion tokens still count from valid reports. The rate uses only pairs with positive duration and valid timing, so incomplete rows cannot inflate tokens per second or fabricate a one-millisecond sample. Unknown first-token timing uses the whole measured duration. No new fields, collection, storage, permissions, workflow or deployment.

Vitest regressions were written, not run; no eligible existing workflow on main.
