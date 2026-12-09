export type Admission={allowed:boolean;reason:'telemetry_unavailable'|'memory_headroom'|'memory_pressure'|'admitted';freeMiB?:number;pressure?:'normal'|'warning'|'critical'|'unknown';usedSwapMiB?:number|null;totalSwapMiB?:number|null};
export function admitEmbeddingUsage(usage:unknown,requiredBytes?:number):Admission;
export function estimateEmbeddingPayload(request:Record<string,unknown>,dims:number):number;
