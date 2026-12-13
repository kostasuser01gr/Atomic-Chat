# Cycle 38: Do not guess which document a citation names

Source: [LlamaIndex CitationQueryEngine](https://github.com/run-llama/llama_index/blob/abf5e30743f8c2c46fce69c9a935091e10423fb9/llama-index-core/llama_index/core/query_engine/citation_query_engine.py) ([MIT](https://github.com/run-llama/llama_index/blob/abf5e30743f8c2c46fce69c9a935091e10423fb9/LICENSE)). Its citation flow uses an explicit reference per retrieved source passage. Atomic keeps its existing readable citation syntax and adapts that principle by refusing to attach a link when one label refers to more than one retrieved passage.

For example, if different files both return `[FINDINGS.md §3]`, the chat shows that citation as text rather than opening whichever document was indexed last. Repeated results from the same file and passage are not ambiguous. Unique citations, known legacy IDs and existing markup retain their current behavior. No new dependency, permissions, tool calls, or storage.

Regression tests cover equal labels for separate files, order independence, repetition, unambiguous passages, and conflicting aliases. Runtime execution is tracked separately.
