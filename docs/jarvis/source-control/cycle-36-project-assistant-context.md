# Cycle 36: Inspect the assigned assistant from the project composer

References: [Letta project](https://github.com/letta-ai/letta/tree/8816d3a8516893bfdc0fa14bfb1235226012e295), [license](https://github.com/letta-ai/letta/blob/8816d3a8516893bfdc0fa14bfb1235226012e295/LICENSE) and [shared memory and read-only blocks](https://docs.letta.com/v1-sdk/memory/shared-memory). Letta separates shared instructions from per-agent context and can make a block read-only. Atomic borrows the inspectable, read-only context pattern without adding Letta, another store, or a new memory mechanism.

On a new chat for a project with an assigned assistant, the existing composer offers a collapsed preview of that assistant's saved instructions. It labels the actual assistant, renders plain text, and closes when the project or assignment changes. It never substitutes another assistant for a missing assignment. This is not a trace of the final assembled prompt, does not alter instruction injection, and makes no service calls or writes when opened. The Pi agent composer is unchanged.

Tests cover disclosure, plain text, missing and blank records, and project/assignment switches. Runtime execution is tracked separately.
