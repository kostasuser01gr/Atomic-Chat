import type {RepositoryManifest,MemorySnapshot} from './project-memory.mjs';
export type SourceSelection={path:string;oid:string;line:number};
export type SourceHit=SourceSelection & {text:string;score:number};
export function verifySourceBlobs(manifest:unknown,subtle?:SubtleCrypto):Promise<RepositoryManifest>;
export function searchRepositorySources(manifest:RepositoryManifest,query:string):SourceHit[];
export function compileSourceContext(state:MemorySnapshot,selections:SourceSelection[]):string;
