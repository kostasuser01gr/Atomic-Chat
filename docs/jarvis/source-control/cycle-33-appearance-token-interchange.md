# Cycle 33 — Appearance token interchange

Source: [Penpot token import coverage](https://github.com/penpot/penpot/blob/31c139b49f349699cb838968c8504f0f6813a360/frontend/test/frontend_tests/tokens/import_export_test.cljs), MPL-2.0. The independent Atomic implementation uses the documented interchange shape, not Penpot code.

The existing Theme menu adds **Copy appearance tokens (JSON)**. It copies only the application's configured base type size and active light/dark sidebar preset as one design-token set. It uses the existing clipboard helper, tells the user whether copying worked, and does not change settings or transmit anything. Paste the output into a JSON file for use with a compatible design-token importer.

The output shape was checked against Penpot's published fixture. A live Penpot round trip, supported locales' appearance and Vitest execution are not claimed. Unit and UI tests cover deterministic structure, malformed settings, and success/failure of clipboard copy.
