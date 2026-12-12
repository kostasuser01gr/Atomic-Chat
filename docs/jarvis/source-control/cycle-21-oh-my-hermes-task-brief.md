# Cycle 21: Oh-My-Hermes task brief

Source: [Oh-My-Hermes workflow documentation](https://github.com/rlaope/oh-my-hermes/blob/939d8c83bbb3fa612f0a3709c9be5777f7939374/docs/WORKFLOWS.md), MIT. This is an original Atomic implementation of optional scoping and explicit verification criteria, not a port of its workflow runtime.

In the existing project's agent task composer, enable the task brief, enter scope and a checkable criterion (800 characters each) and submit through the ordinary chat input. The first message includes both fields and asks the assistant to separate plans, work reported and checks actually run. Project changes do not share the active brief. An incomplete brief prevents task creation; without the option, existing submission is unchanged. The brief does not set permissions, dispatch tools separately, change model/workspace selection or establish proof of completion.

Tests cover an incomplete/complete brief, normal thread creation, and project isolation. Oh-My-Hermes agents, orchestration, runtime evidence verification, and its desktop/mobile app are outside this slice.
