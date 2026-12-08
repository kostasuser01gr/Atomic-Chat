# Component license reconciliation — release gate remains open

Evidence at source 9c5fa5900c35a1b543c66a0fdd8d237ee7506194.
This is a manifest and license-file audit, not a legal opinion.

- Root LICENSE: Apache-2.0, includes Atomic Chat and Menlo Research notices.
- src-tauri/Cargo.toml: Apache-2.0.
- core/package.json (@janhq/core): AGPL-3.0.
- Inspected assistant, atomic-engine, atomic-prism, download, foundation-models,
  llamacpp-upstream and mlx extension manifests: AGPL-3.0.
- Conversational extension manifest: MIT.
- web-app and two sampled Tauri plugin API manifests: no license field.
- Separate atomic-chat-core v0.24.16: MIT declaration in package manifest;
  separate tagged LICENSE could not be located in the earlier audit.
- Pi v1.7.0: MIT license file verified earlier.

The pinned Git tree contains a root LICENSE and no separate files named
LICENSE under the inspected core and extension paths. This does not resolve
the scope of the declarations, historical rights, or bundled third-party
notices. Do not silently overwrite AGPL declarations with Apache-2.0 or assume
the root license supersedes all components.

Before distributing a build: establish authoritative component license scope,
preserve applicable copyright/license notices, reconcile the packaged extension
and native dependency license texts, provide applicable corresponding source
and notices where required, and obtain clarification of inconsistent declarations.
Do not declare compliance solely from package metadata or the public fork.

No existing license text or declaration was changed.
