export type TaskStatus='ready'|'active'|'blocked'|'done'
export type ProjectTask={id:string;title:string;criterion:string;status:TaskStatus;receipt:string;version:number;createdAt:number;updatedAt:number}
export type ProjectTaskAction={type:'task-create';title:string;criterion:string}|{type:'task-transition';id:string;base:number;status:TaskStatus;receipt:string}
export function taskTransitions(status:TaskStatus):TaskStatus[]
export function validateTasks(tasks:unknown):ProjectTask[]
export function changeTask(tasks:ProjectTask[],action:ProjectTaskAction,now:number,newId:string):ProjectTask[]
