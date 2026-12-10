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
