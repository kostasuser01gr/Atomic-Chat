# Cycle 23: ranked model suggestions

Primary source: [cmdk README, MIT](https://github.com/dip/cmdk/blob/dd2250ed608443e8f32bafc5fa2d1d07a3746aa3/README.md).
The source documents custom search filtering and ranking in a combobox.
This independent implementation ranks the existing native model combobox's
suggestions by exact, prefix, substring, and model-ID segment matches, with
original IDs and stable source order on ties. Queries can combine separate
segments, such as `4b qwen`. No dependency, service, network request, model
approval, execution, or change to the combobox's value contract is added.
This is search ranking, not a global command palette or cmdk installation.

Target unit tests: `web-app/src/lib/__tests__/model-suggestion-search.test.ts`.
Runtime verification is pending: no suitable existing workflow is enabled
for this change under the GitHub-only execution boundary.
