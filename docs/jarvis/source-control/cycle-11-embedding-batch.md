# Cycle 11: embedding batch integrity

[OmniDeBERTa v2](https://arxiv.org/abs/2612.11176v2) describes projecting text,
images and speech into an aligned embedding space. Atomic now enforces a
necessary batch boundary in existing thread and project ingestion: exactly
one dense finite vector per requested chunk, in original input order, at one
consistent dimensionality. Malformed batches fail before a file, collection
or chunk is created. Valid re-ordered responses remain accepted.

This cycle does not add model weights, a runtime for OmniDeBERTa, new
modalities in document ingestion, or permission to compare vectors from
unrelated checkpoints. Shared dimension is not shared model identity.
Scope remaining: prove an engine/checkpoint match and establish model-space
provenance and real text/image/audio retrieval parity before enabling a
multimodal provider. No external model code executes here.

The vector extension tests exercise the success and rejection paths. See
`state/evidence.json` for the actual test-run status.
