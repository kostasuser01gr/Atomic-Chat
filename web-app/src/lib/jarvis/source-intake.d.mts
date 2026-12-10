export type SourceKind='github'|'hf-model'|'hf-space'|'hf-dataset'|'social-post'
export type SourceDecision='investigate'|'adopt'|'reject'
export type SourceReview={url:string;decision:SourceDecision;expected:string;bytes:number|null;license:string}
export type SourceInfo={url:string;kind:SourceKind;project:string;revision:string|null;file:string|null}
export const MAX_CANDIDATE_FILE_BYTES:number
export const SOURCE_DECISIONS:readonly SourceDecision[]
export function classifySource(value:unknown):SourceInfo
export function normalizeSourceReview(value:unknown):SourceReview
export function checkSourceReview(value:unknown):SourceReview
export function candidateAssessment(review:SourceReview):{source:SourceInfo;fit:'over-limit'|'needs-evidence'|'declared-size-fits'|null}
export type ImportedSourceIdea={title:string;body:string;review:SourceReview}
export const SOURCE_IMPORT_MAX_ROWS:number
export const SOURCE_IMPORT_MAX_BYTES:number
export function parseSourceImport(raw:unknown):ImportedSourceIdea[]
export function previewSourceImport(raw:unknown,existing:readonly {title:string;review?:SourceReview}[]):ImportedSourceIdea[]
export const SOURCE_STARTER_JSONL:string
