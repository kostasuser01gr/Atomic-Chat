export type ProjectEvidenceThread = {id:string;title?:string;updated?:number;metadata?:{project?:{id:string}}};
export type ProjectEvidence = {threadId:string;threadTitle:string;messageId:string;role:'user'|'assistant';excerpt:string;score:number;createdAt:number};
export type ProjectEvidenceReport = {results:ProjectEvidence[];totalMatches:number;eligibleThreads:number;scannedThreads:number;failedThreads:number;emptyThreads:number;limitedThreads:number;threadLimit:number;messageLimit:number};
export function searchProjectEvidence(projectId:string,threads:readonly ProjectEvidenceThread[],query:string,fetchMessages:(id:string)=>Promise<unknown>,signal?:AbortSignal):Promise<ProjectEvidenceReport>;
