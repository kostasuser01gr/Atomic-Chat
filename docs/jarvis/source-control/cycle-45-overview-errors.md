# Cycle 45: Separate errors from ordinary server activity

Primary reference: [Dify Run History](https://docs.dify.ai/en/cloud/use-dify/debug/history-and-logs); [Dify license at the inspected revision](https://github.com/langgenius/dify/blob/1e17da8bd1b4d160431a9d9cee933c7acf0b91d5/LICENSE) includes additional restrictions. No Dify code, dependency or service is used.

The existing Server Overview activity disclosure can filter the in-memory activity feed to failed requests and error-level events. The filter precedes the existing eight-row cap so ordinary traffic does not hide eligible failures. Warning and cancelled rows are distinct and are not classified as errors. No inspection feed, telemetry, runtime permission, request payload, workflow action, logging retention or deployment changes.

Two Vitest regressions were written, not run; there is no appropriate existing runtime workflow on main.
