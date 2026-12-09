//! Read-only syntax analysis of explicitly imported source text.
use atomic_code_index::{source_facts, Language, SourceFacts};
use serde::Serialize;
use std::path::Path;

#[derive(Debug, Serialize)]
pub struct SourceFactReply {
    language: String,
    #[serde(flatten)]
    facts: SourceFacts,
}

fn analyze_source(path: &str, text: &str) -> Result<Option<SourceFactReply>, String> {
    let Some(language) = Language::from_path(Path::new(path)) else {
        return Ok(None);
    };
    let facts = source_facts(language, text).ok_or("Source parser could not produce a tree")?;
    Ok(Some(SourceFactReply { language: language.as_str().to_owned(), facts }))
}

#[tauri::command]
pub async fn jarvis_source_facts(path: String, text: String) -> Result<Option<SourceFactReply>, String> {
    // The path is used only for language selection. No filesystem reads,
    // shell execution, model calls, or network access.
    tokio::task::spawn_blocking(move || analyze_source(&path, &text))
        .await.map_err(|_| "Source analysis worker failed".to_owned())?
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn extracts_real_ast_definitions_and_identifier_occurrences() {
        let text = "export function restoreSnapshot() {}\nrestoreSnapshot();\n// restoreSnapshot\nconst prose = 'restoreSnapshot';\n";
        let result=analyze_source("src/recovery.ts",text).unwrap().unwrap();
        assert_eq!(result.language,"typescript");
        assert!(!result.facts.syntax_errors);
        assert!(result.facts.definitions.iter().any(|d|d.name=="restoreSnapshot"&&d.line==1));
        let lines:Vec<_>=result.facts.occurrences.iter().filter(|o|o.name=="restoreSnapshot").map(|o|o.line).collect();
        assert_eq!(lines,vec![1,2]);
        let rust=analyze_source("src/lib.rs","fn run() {}\nfn main() { run(); }").unwrap().unwrap();
        assert!(rust.facts.definitions.iter().any(|d|d.name=="run"));
        let python=analyze_source("main.py","def recover():\n    return 1\nrecover()").unwrap().unwrap();
        assert!(python.facts.occurrences.iter().any(|o|o.name=="recover"&&o.line==3));
    }

    #[test]
    fn unsupported_language_and_syntax_recovery_are_explicit() {
        assert!(analyze_source("README.md","restoreSnapshot").unwrap().is_none());
        let result=analyze_source("broken.ts","function broken( {").unwrap().unwrap();
        assert!(result.facts.syntax_errors);
    }
}
