export type LocalTarget={provider:string;modelId:string;sizeBytes:number};
export function admitLocalTarget(providerName:string,provider:unknown,model:unknown):LocalTarget|null;
export function sameTarget(a:LocalTarget|null,b:LocalTarget|null):boolean;
export type LocalAnswer={provider:string;model_id:string;text:string;finish_reason:'stop'|'length'};
export function validAnswer(reply:unknown,target:LocalTarget):reply is LocalAnswer;
