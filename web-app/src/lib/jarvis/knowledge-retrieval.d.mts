import type {MemorySnapshot,MemoryLink} from './project-memory.mjs';
export type RankedNote={id:string;lexical:number;semantic:number|null;score:number;via:MemoryLink[];updatedAt:number};
export type ReadyEmbedding={modelId:string;pid:number;since:number;dims:number;queryPrefix:string;documentPrefix:string;declaredBytes:number};
export function rankNotes(state:MemorySnapshot,query:string):RankedNote[];
export function graphExpand(state:MemorySnapshot,ranked:RankedNote[],limit?:number):RankedNote[];
export function prepareSemantic(state:MemorySnapshot,query:string):{ranked:RankedNote[];candidateIds:string[];inputs:string[]};
export function combineSemantic(state:MemorySnapshot,query:string,reply:unknown,dims:number):{results:RankedNote[];embeddedNotes:number;eligibleNotes:number};
export function readyEmbedding(status:unknown,catalog:readonly unknown[]):ReadyEmbedding|null;
export function sameEmbedding(a:ReadyEmbedding|null,b:ReadyEmbedding|null):boolean;
export function buildEmbeddingInput(state:MemorySnapshot,query:string,ready:ReadyEmbedding):Record<string,unknown>;

export function acquireEmbeddingLease(): (()=>void)|null;
