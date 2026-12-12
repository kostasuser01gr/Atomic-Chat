# Cycle 15: GGUF training resource review

[Unsloth source snapshot](https://github.com/unslothai/unsloth/tree/undefined).
No upstream code, dependency, model, or runtime is imported.

Settings → Hardware → GGUF training resource check compares free VRAM,
free RAM and free disk with independently documented peak needs. Values
are deliberately independent. An 8 GiB VRAM budget does not imply
8 GiB RAM or a compatible GPU. For a shared-memory machine do not
count the same allocation twice; use the budget guidance for the chosen
backend. A small GGUF file or a successful inference load is not proof
that fine-tuning fits. Reported budgets are neither hardware certification
nor a training launch. Entries are not persisted.

Native training, automated offload planning, and runtime/backend
compatibility checks are outside the implemented slice.
