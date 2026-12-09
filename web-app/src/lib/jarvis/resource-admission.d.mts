export type Admission={allowed:boolean;reason:'telemetry_unavailable'|'memory_headroom'|'cpu_load'|'admitted';freeMiB?:number;reserveMiB?:number};
export function admitEmbeddingUsage(usage:unknown):Admission;
