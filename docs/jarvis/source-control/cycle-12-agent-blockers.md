# Cycle 12: agent setup blockers on Server Overview

Inspired by [George Railean's fleet concept](https://dribbble.com/shots/27915114-AI-Agent-Fleet-Management-Observability-Dashboard-UI):
rank actionable causes rather than forcing the user to inspect every card.
Existing local detection supplies the only facts. The panel ranks confirmed
missing apps and installed tools still needing guided setup. Unknown tools,
manual-only integrations and transitions already in progress are omitted.
Selecting a reason filters existing cards; it never installs or connects.

This is not the concept's 3D graph or a fleet-wide execution and credential
monitor. Those views would require real dependency and run-state evidence;
they were not added. No visual assets, source code, or metrics were copied.
