# Cycle 37: Only explicit tool approval controls resolve a request

References: [CopilotKit useHumanInTheLoop](https://docs.copilotkit.ai/reference/v2/hooks/useHumanInTheLoop) and [repository MIT license](https://github.com/CopilotKit/CopilotKit/blob/3bddf3c9cc8e14227768e79598415335d41bb8b4/LICENSE). The useful pattern is a visible confirmation control that submits the human decision, not a general composer gesture. Atomic implements that boundary directly without adding a dependency.

The existing card above the agent composer no longer converts window-wide Cmd or Ctrl + Enter into Allow once, and does not autofocus approval when it appears. The user can tab to a decision and activate the focused button by keyboard or click. Deny, Allow once and policy-controlled persistent permission keep their existing behavior. This does not change policy, permissions, server-side enforcement or the set of available tools.

Regression coverage checks both modifier shortcuts, unrelated Escape, focus preservation, and the existing explicit decision controls. Runtime execution is tracked separately.
