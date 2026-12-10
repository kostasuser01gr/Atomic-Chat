export type SourceKind='github'|'hf-model'|'hf-space'|'social-post'
export type SourceDecision='investigate'|'adopt'|'reject'
export type SourceReview={url:string;decision:SourceDecision;expected:string;bytes:number|null;license:string}
export type SourceInfo={url:string;kind:SourceKind;project:string;revision:string|null;file:string|null}
export const MAX_CANDIDATE_FILE_BYTES:number
export const SOURCE_DECISIONS:readonly SourceDecision[]
export function classifySource(value:unknown):SourceInfo
export function normalizeSourceReview(value:unknown):SourceReview
export function checkSourceReview(value:unknown):SourceReview
export function candidateAssessment(review:SourceReview):{source:SourceInfo;fit:'over-limit'|'needs-evidence'|'declared-size-fits'|null}
