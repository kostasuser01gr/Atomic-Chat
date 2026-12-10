import type {MemorySnapshot} from './project-memory.mjs'
export type SearchKind='note'|'source'|'task'|'canvas'|'checkpoint'
export const PROJECT_SEARCH_KINDS:readonly SearchKind[]
export type ProjectSearchHit={key:string;kind:SearchKind;title:string;excerpt:string}
export function searchProject(snapshot:MemorySnapshot,query:string,kind?:SearchKind|'all'):{hits:ProjectSearchHit[];matched:number;cappedNotes:boolean}
