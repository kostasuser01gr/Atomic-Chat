import type {ThreadFolder} from '../../services/projects/types';
type ProjectStorage = Pick<Storage,'getItem'|'setItem'>;
export type ProjectStorageState={state:{folders:ThreadFolder[];pendingMemoryPurges:string[]};version:number};
export function readProjectState(storage:ProjectStorage,key:string):ProjectStorageState;
export function replaceProjectFolders(storage:ProjectStorage,key:string,folders:ThreadFolder[]):void;
export function commitProjectDeletion(storage:ProjectStorage,key:string,id:string):boolean;
export function recoverProjectDeletion(storage:ProjectStorage,key:string,id:string,purge:(id:string)=>Promise<void>):Promise<boolean>;
