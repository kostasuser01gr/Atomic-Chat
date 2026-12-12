# Cycle 18: CI incident review

Source: [Opaluwa Emidowojo's CI/CD Troubleshooting Handbook](https://www.freecodecamp.org/news/how-to-debug-cicd-pipelines-handbook).
Original Atomic implementation grounded in the handbook's separation of log signals,
diagnosis and incident evidence. No external source code or infrastructure imported.

Settings → General → CI incident review accepts a manually sanitized excerpt.
It uses fixed diagnostic rules (dependency, authorization, capacity, network and
test), returns source line numbers and fixed suggestions, and clears input
following analysis. No log content is included in results, sent to support,
persisted, or passed to a model. The UI instructs the user not to paste secrets;
it is not a general-purpose secret scanner. The domain function bounds characters
and lines and reports skipped long lines. Signals are not root-cause findings.

Vitest cases cover line numbering, overlapping signals, non-disclosure and caps.
Hosted runtime execution is pending. Live log/metrics/traces aggregation,
telemetry infrastructure and automated postmortems are outside this cycle.
