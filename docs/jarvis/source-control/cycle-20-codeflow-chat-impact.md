# Cycle 20: CodeFlow-inspired change impact in project Chat

Primary source: [CodeFlow README](https://github.com/braedonsaunders/codeflow/blob/b70af01cfd1a1cec4b02075b124fdd1ec8cc33be/README.md), MIT at the same commit.
Original Atomic implementation of reverse dependency reachability. No CodeFlow
code, scanner, remote service, workflow or package imported.

Open Impact inside a project Chat header, paste the existing Architecture Review
v1 spec, and select the component that would change. The tool uses the existing
validator and reports direct/transitive dependents, distinguishing declared-only
from paths backed by observations. Counts are properties of the supplied graph,
not guarantees about the codebase. State is scoped to the current project/thread
and cleared on dialog close. No file read, upload, execution, or storage occurs.

The added test exercises cycles, observed-only edges, declared-only paths and
isolated components. Runtime tests were not run. Automatic repo scanning, real
PR changes, ownership, graphical layout, exports and file opening are outside
this slice.
