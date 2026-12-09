import type {RepositoryManifest,MemorySnapshot} from './project-memory.mjs';
export type SourceSelection={path:string;oid:string;line:number};
export type SourceHit=SourceSelection & {text:string;score:number};
export function verifySourceBlobs(manifest:unknown,subtle?:SubtleCrypto):Promise<RepositoryManifest>;
export function searchRepositorySources(manifest:RepositoryManifest,query:string):SourceHit[];
export function compileSourceContext(state:MemorySnapshot,selections:SourceSelection[]):string;

import type {ReadyEmbedding} from './knowledge-retrieval.mjs';
export type SourceSearchProgress={batches:number;segments:number;lines:number};
export function semanticSourceSearch(manifest:RepositoryManifest,query:string,ready:ReadyEmbedding,embed:(request:Record<string,unknown>)=>Promise<unknown>,options?:{signal?:AbortSignal;onProgress?:(progress:SourceSearchProgress)=>void}):Promise<SourceSearchProgress & {results:SourceHit[]}>;
