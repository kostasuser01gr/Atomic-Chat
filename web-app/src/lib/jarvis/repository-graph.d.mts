import type {MemorySnapshot} from './project-memory.mjs';
import type {SourceSelection} from './repository-source.mjs';
export type GraphNode={id:string;type:string;label:string;path?:string;oid?:string;line?:number;kind?:string;trust?:string;commit?:string};
export type GraphEdge={from:string;to:string;relation:string};
export type GraphSymbolHit=SourceSelection & {name:string;role:'definition'|'occurrence';kind?:string;syntaxErrors:boolean};
export function buildProjectGraph(state:MemorySnapshot):{nodes:GraphNode[];edges:GraphEdge[]};
export function searchGraphSymbols(state:MemorySnapshot,query:string):GraphSymbolHit[];

export type RepositoryDependency=import('./project-memory.mjs').ImportFact & {path:string;oid:string;status:string;targets:{path:string;oid:string}[];syntaxErrors:boolean};
export function repositoryDependencies(state:MemorySnapshot):RepositoryDependency[];
