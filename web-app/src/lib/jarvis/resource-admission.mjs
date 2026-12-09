// Native SystemUsage reports MiB. Use the OS's measured pressure and available
// memory instead of an assistant-selected CPU threshold or fixed RAM reserve.
// Older native builds may omit the new fields; label the pressure as unknown.
function admitEmbeddingUsage(usage,requiredBytes=0){
  const total=usage?.total_memory,used=usage?.used_memory;
  if(!Number.isSafeInteger(total)||total<=0||!Number.isSafeInteger(used)||used<0||used>total||!Number.isSafeInteger(requiredBytes)||requiredBytes<0)return {allowed:false,reason:"telemetry_unavailable"};
  const freeMiB=usage.available_memory??(total-used);
  const pressure=usage.memory_pressure??"unknown";
  if(!Number.isSafeInteger(freeMiB)||freeMiB<0||freeMiB>total||!["normal","warning","critical","unknown"].includes(pressure))return {allowed:false,reason:"telemetry_unavailable"};
  const data={freeMiB,pressure,usedSwapMiB:usage.used_swap??null,totalSwapMiB:usage.total_swap??null};
  if(pressure==="warning"||pressure==="critical")return {...data,allowed:false,reason:"memory_pressure"};
  if(freeMiB===0||requiredBytes>freeMiB*1024*1024)return {...data,allowed:false,reason:"memory_headroom"};
  return {...data,allowed:true,reason:"admitted"};
}
function estimateEmbeddingPayload(request,dims){
  if(!Array.isArray(request?.input)||!request.input.every(text=>typeof text==="string")||!Number.isSafeInteger(dims)||dims<=0)throw Error("Invalid embedding request");
  const bytes=new TextEncoder().encode(JSON.stringify(request)).length+request.input.length*dims*8;
  if(!Number.isSafeInteger(bytes))throw Error("Invalid embedding allocation estimate");
  return bytes;
}
export {admitEmbeddingUsage,estimateEmbeddingPayload};
