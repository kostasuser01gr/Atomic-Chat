export type CanvasFormat='text'|'markdown'|'code'
export type CanvasVersion={number:number;body:string;at:number}
export type CanvasDocument={id:string;title:string;format:CanvasFormat;versions:CanvasVersion[]}
export type CanvasAction=
  | {type:'canvas-create';title:string;format:CanvasFormat;body:string}
  | {type:'canvas-save';id:string;base:number;body:string}
  | {type:'canvas-restore';id:string;base:number;version:number}
  | {type:'canvas-delete';id:string;base:number}
export const CANVAS_FORMATS:readonly CanvasFormat[]
export const CANVAS_MAX_TEXT:number
export function validateCanvas(items:unknown):CanvasDocument[]
export function changeCanvas(items:CanvasDocument[],action:CanvasAction,now:number,newId:string):CanvasDocument[]
export type CanvasSelection={id:string;base:number;start:number;end:number;excerpt:string}
export type CanvasDiff={prefix:number;suffix:number;rows:{kind:'remove'|'add'|'same';text:string}[];coarse:boolean;added:number;removed:number}
export function compareCanvas(before:string,after:string):CanvasDiff
export function pinCanvasSelection(doc:CanvasDocument|undefined,start:number,end:number):CanvasSelection
export function makeCanvasRewriteContext(snapshot:{projectId:string;revision:number;deleted:boolean;canvas?:CanvasDocument[]},pin:CanvasSelection,instruction:string):{question:string;context:string}
export function parseCanvasReplacement(reply:unknown):string
export function applyCanvasReplacement(doc:CanvasDocument,pin:CanvasSelection,replacement:string):string
