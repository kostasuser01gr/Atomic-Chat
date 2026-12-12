# Cycle 13: read-only review of typed decisions

Server → Engine & model can review a manually pasted AnyJev/Tacit result
(`answer` and `probs`) or up to eight results supplied for the same question.
It validates bounds, labels and normalization, and abstains if the leaders
disagree or any result falls below a 0.8 leading score or 0.2 margin.
These are review thresholds, not a calibrated safety or accuracy measure.
The view stores nothing persistently, makes no calls, and cannot authorize
or execute an action.

This does not run AnyJev, generate rotations, replicate its L0 prior
correction, verify that pasted runs are independent, or install Tacit weights.
Those capabilities need an independently verified engine/logit path.

Reference: [AnyJev at its reviewed revision](https://github.com/nokia-applied-research/AnyJev/tree/35311c58955716cb8955ce1368a665988bc63735).
