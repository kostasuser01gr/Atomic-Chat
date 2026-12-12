# Cycle 17: compare LoRA base GGUF fingerprints

[Unsloth's GGUF training guide](https://unsloth.ai/docs/get-started/fine-tuning-llms-guide/gguf-training)
describes training a separate adapter while the quantized base remains frozen.
Hub → LoRAs now compares the complete ordered SHA-256 list recorded by a
training pipeline against an independently obtained candidate list. It reports
a different shard count or the exact shard positions that differ. A different
fingerprint does not diagnose incompatibility; it means exact byte identity
with the recorded base has not been established.

The tool neither calculates file hashes nor validates manifest provenance.
It does not train, install or enable adapters. Runtime compatibility, offload
setup and artifact integrity beyond the compared text require separate testing.
