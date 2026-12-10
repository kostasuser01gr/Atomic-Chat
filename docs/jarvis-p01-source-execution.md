# Atomic Chat: source-to-task intake and local model evaluation

## Evidence classification (2026-12-10)

- **VERIFIED_PUBLIC:** The [GitHub profile](https://github.com/kostasuser01gr) and its public repository metadata. The companion JSON records **default-branch tree** coverage, recognized manifests/configuration paths and workflow filenames, and separately the observed branch counts. File presence does not establish functional behavior, workflows on other refs, coverage of GitHub Packages, or an audit of every file. No private repository data is used.
- **VERIFIED_PUBLIC:** [Hugging Face Code Generation Spaces](https://huggingface.co/spaces?category=code-generation&p=1): 24 + 24 + 24 + 19 results across pages 1–4, 0 on page 5 in a prior same-day snapshot (91 distinct entries). A separate targeted model metadata sample returned 35 entries. These are bounded catalog slices, not a model benchmark or all of Hugging Face.
- **VERIFIED_PUBLIC:** [BigCodeBench dataset](https://huggingface.co/datasets/bigcode/bigcodebench) and its [evaluator Space](https://huggingface.co/spaces/bigcode/bigcodebench-evaluator) separate inputs, expected outcomes and evaluation. Applied that idea without importing datasets, installing their dependencies, or running generated code.
- **INFERRED_FROM_CONTEXT:** The failure boundaries worth borrowing are explicit acceptance evidence from the PR auditor, cloud-independent workflows from the automation portfolio, and reviewable state from AdaptiveAI-Workspace. Default-branch paths establish structure, not feature parity. No project code or logs were copied into Atomic Chat.
- **GATED_PENDING_INGESTION:** Instagram Saved; X user/all and Home; LinkedIn profile and Feed; Threads Saved and Home. None is a verified source of specific saved items here. Do not copy entire feeds or provision login, tokens or scraping. Paste your own summary and an individual permalink. No saved item was supplied or imported in this change.

## 1. Convert a source into an actionable local task

Open an ordinary project → **Project memory → Project source inbox → Import source ideas**. Paste JSONL or the same JSONL inside one Markdown fence labeled `jsonl`. Preview first; nothing is written until the separate import button is used. **Load public starter ideas** drafts four curated items from public sources without overwriting an existing draft.

```jsonl
{"url":"https://huggingface.co/datasets/bigcode/bigcodebench","title":"Add a fixed coding check","idea":"Compare installed models on the same small coding fixtures without executing their output.","expected":"All six trials return the expected JSON, and the receipt includes latency and the exact model digest."}
```

For Instagram, X, LinkedIn and Threads use a post permalink in `url`, never the feed or saved-page URL. The four fields are required; private notes, credentials and pasted HTML are unnecessary. `idea` is the proposed action, `expected` is how to tell whether it passed, and the record starts in `investigate`: it is not authorization, independent verification, or a runnable tool invocation.

| Path | Contract |
|---|---|
| `web-app/src/lib/jarvis/source-intake.mjs` / `.d.mts` | `parseSourceImport(raw) → {title,body,review}[]` and `previewSourceImport(raw, existing)`; bounded 100 entries / 256 KiB UTF-8. Reuses HTTPS allowlist and removes query parameters; dataset links are distinct from weights. |
| `web-app/src/containers/ProjectSourceIntakePanel.tsx` | Draft → preview at a specific project revision → explicit save; changed draft or revision requires another preview. Shows criterion and sanitized link as text in preview. |
| `web-app/src/lib/jarvis/project-memory.mjs` / `.d.mts` | `{type:"import-source-ideas",raw}`, revalidated in a single IndexedDB transaction. Stores manual decision notes, one revision increment, same-project only. No automatic context promotion or learning. |
| `web-app/src/containers/ProjectMemoryPanel.tsx` | Existing ordinary-project gate, revision compare-and-swap and optional read-only conflict refresh. No automatic resubmission. |

Invalid rows, duplicate normalized URL/title pairs, stale revisions, deleted projects and failed storage cannot partially save a batch. Edits and removal reuse the existing source/note tools. No source requests, logins, service credentials, model calls, packages, or model downloads are introduced by import.

## 2. Compare installed local model candidates

| Candidate, single Q4_K_M file | Hub disk size (rounded) | Screening decision |
|---|---:|---|
| [Qwen2.5-Coder-1.5B](https://huggingface.co/Qwen/Qwen2.5-Coder-1.5B-Instruct-GGUF/tree/main) | 1.12 GB | Apache-2.0 metadata. First low-footprint baseline; accuracy unmeasured. |
| [Qwen2.5-Coder-3B](https://huggingface.co/Qwen/Qwen2.5-Coder-3B-Instruct-GGUF/tree/main) | 2.10 GB | Hub flags qwen-research. No adoption or redistribution recommendation; review terms separately. |
| [Qwen2.5-Coder-7B](https://huggingface.co/Qwen/Qwen2.5-Coder-7B-Instruct-GGUF/tree/main) | 4.68 GB | Apache-2.0 metadata. Compare against the small baseline only if already local; expected higher resource demand is a hypothesis. |

Published size is not peak RAM, quality, latency or a digest verification. No inference was run on those model weights for this report. HF ZeroGPU is hosted with usage quotas and hosting eligibility; it is not the offline execution path. [Official ZeroGPU limits and eligibility](https://huggingface.co/docs/hub/spaces-zerogpu).

`scripts/jarvis-local-coder-benchmark.mjs` uses only an already-running [Ollama](https://docs.ollama.com/api/generate) server at `127.0.0.1:11434`. It refuses missing tags, invalid digests and reported disk sizes above 8,000,000,000 bytes. It runs three synthetic coding-reasoning fixtures twice, sequentially, with fixed seed/context and output bound. It checks JSON values, never executes generated code, refuses redirects, times out and caps responses. It records wall time, nearest-rank p95, correctness, Ollama-reported load time/loaded bytes/GPU bytes where available, and verifies the model digest again. Six samples are a smoke comparison, not a stable latency SLO. No true cold start or peak system RAM is claimed. It does not change model profiles or Ollama settings; generation can load and warm the model in memory.

```sh
# Run in the Atomic Chat checkout. Select an existing exact tag; never use pull for this check.
ollama list
node scripts/jarvis-local-coder-benchmark.mjs qwen2.5-coder:1.5b
```

Exit 0 = six correct; 2 = completed but one or more answers differ; 1 = precondition/transport/identity failure. This does not certify the Tauri/GGUF path or LM Studio.

## Deterministic verification

```sh
node --test web-app/src/lib/jarvis/*.test.mjs scripts/jarvis-repository-export.test.mjs scripts/jarvis-local-coder-benchmark.test.mjs
JARVIS_CHROME=/path/to/chrome node scripts/jarvis-memory-browser-test.mjs
JARVIS_CHROME=/path/to/chrome node scripts/jarvis-checkpoint-browser-test.mjs
```

Expected at this revision: 45 Node tests and 20 + 20 Chromium assertions. The benchmark protocol is tested with a mock Ollama boundary. The Chromium storage checks use real local IndexedDB. No published release, app bundle, paid service, or desktop-native inference is required for these checks.


## Από πηγή σε εργασία μέσα στο Atomic Chat

| Evidence | Πρακτική και πηγή | Σημείο ενσωμάτωσης | Αποδοχή |
|---|---|---|---|
| VERIFIED_PUBLIC | [Hive: goals and outcomes](https://github.com/aden-hive/hive/blob/main/docs/key_concepts/goals_outcome.md), προτάσεις με ελέγξιμο αποτέλεσμα | `ProjectSourceIntakePanel.tsx` → `task-from-source` → `project-tasks.mjs` | Ρητή μετατροπή μιας εγγραφής σε Ready task με κριτήριο, προέλευση και χωρίς εκτέλεση. |
| VERIFIED_PUBLIC | [BigCodeBench](https://huggingface.co/datasets/bigcode/bigcodebench), σταθερό input/expected vs αποτέλεσμα | Υπάρχων `jarvis-local-coder-benchmark.mjs` και χειροκίνητο task receipt | Διάκριση μεταξύ καταγεγραμμένου αποτελέσματος, πραγματικής δοκιμής και απλής πρότασης. Δεν ξαναφορτώνονται τα weights. |
| PROJECT_CONTEXT | GitHub inventory and local Project Canvas / Tasks | `project-memory.mjs` και `ProjectTasksPanel.tsx` | Μία αναθεώρηση ανά μετατροπή, απόρριψη διπλοτύπου, project isolation και ασφαλής σύνδεσμος προέλευσης μετά από διαγραφή σημείωσης. |
| GATED_AWAITING_EXPORT | Instagram/X/LinkedIn/Threads: μόνο ό,τι δίνει ο ιδιοκτήτης | Υπάρχον import JSONL/Markdown → ίδιο κουμπί | Επικόλλησε το permalink και τα πεδία url/title/idea/expected. Το feed δεν αναγινώσκεται και το περιεχόμενο δεν αποκτά άδειες. |

Στο **Project source inbox**, το **Create task from source** δημιουργεί μία εργασία από μία υπάρχουσα, μη απορριφθείσα πρόταση. Το task κρατά το αρχικό URL και την τότε κατάσταση αξιολόγησης· αλλαγή ή διαγραφή της πηγής δεν αλλάζει το ιστορικό του task. Η τεχνική υλοποίηση μιας ιδέας δεν ξεκινά αυτόματα. Δεν προστέθηκε βιβλιοθήκη, λογαριασμός ή πληρωμένο API. Η απογραφή GitHub καταγράφει τις ελεγμένες δημόσιες branches και default-branch trees, όχι πλήρη εκτέλεση όλων των workflows ούτε πιστοποίηση των GitHub Packages.

Προτεραιότητες για αυτό το πέρασμα (αξία / συμβατότητα / τοπικό €0, από 5): source→task **5/5/5**, επανάχρηση του τοπικού benchmark **4/5/5**, hosted ZeroGPU ως runtime **2/2/1** και εκτός εγκατάστασης. Δοκιμή: `node --test web-app/src/lib/jarvis/project-tasks.test.mjs` (4/4) και `JARVIS_CHROME=/path/to/chrome node scripts/jarvis-memory-browser-test.mjs` (22/22 για αυτό το commit).
