# Cycle 35: Respect selected attachments in chat retrieval

Source: [Haystack in-memory embedding retriever](https://github.com/deepset-ai/haystack/blob/ec258fcb9d152cf5cc2fd0e3ce19c053dfd8ec72/haystack/components/retrievers/in_memory/embedding_retriever.py) ([Apache 2.0](https://github.com/deepset-ai/haystack/blob/ec258fcb9d152cf5cc2fd0e3ce19c053dfd8ec72/LICENSE)). Haystack applies retrieval filters to narrow document search. This is an original Atomic implementation of that limited pattern; it does not add Haystack as a dependency.

The existing attachment retrieval tool searches all attached documents only when no file filter is supplied. When an explicit filter matches nothing or the selected attachments cannot be verified, it returns no passages and a note, without computing embeddings or querying the vector store. Partial matches keep their existing matching documents and note. Results outside the selected file IDs are discarded before ranking and citation. The behavior applies equally to thread and project queries through the shared retrieval path; it is not a new authorization boundary.

Regression cases cover an unmatched file, an empty selection, an unavailable listing, unexpected unrelated hits, matching file names, and the unchanged unrestricted path. Runtime test execution is tracked separately.
