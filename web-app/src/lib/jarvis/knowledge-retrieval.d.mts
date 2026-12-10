import type {MemorySnapshot,MemoryLink} from './project-memory.mjs';
export type RankedNote={id:string;lexical:number;semantic:number|null;score:number;via:MemoryLink[];updatedAt:number};
export type ReadyEmbedding={modelId:string;pid:number;since:number;dims:number;queryPrefix:string;documentPrefix:string;declaredBytes:number};
export type SearchRecoveryPreview={without:{outcome:'stopped'|'lexical';matches:number};with:{outcome:'stopped'|'lexical';matches:number};current:'off'|'lexical'};
export function previewSearchRecovery(state:MemorySnapshot,query:string,signal?:AbortSignal):SearchRecoveryPreview;
export function rankNotes(state:MemorySnapshot,query:string):RankedNote[];
export function graphExpand(state:MemorySnapshot,ranked:RankedNote[],limit?:number):RankedNote[];
export function readyEmbedding(status:unknown,catalog:readonly unknown[]):ReadyEmbedding|null;
export function sameEmbedding(a:ReadyEmbedding|null,b:ReadyEmbedding|null):boolean;

export function acquireEmbeddingLease(): (()=>void)|null;

export type MemorySearchProgress={embeddedNotes:number;eligibleNotes:number;segments:number};
export function semanticMemorySearch(state:MemorySnapshot,query:string,ready:ReadyEmbedding,embed:(request:Record<string,unknown>)=>Promise<unknown>,options?:{signal?:AbortSignal;onProgress?:(progress:MemorySearchProgress)=>void}):Promise<MemorySearchProgress & {results:RankedNote[]}>;
