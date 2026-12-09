// Hardware plugin units verified in src-tauri/plugins/tauri-plugin-hardware/src/commands.rs.
function admitEmbeddingUsage(usage){
  // Native hardware plugin reports MiB, CPU percentage; this is a fresh
  // conservative admission heuristic, not a reservation or OS pressure API.
  const total=usage?.total_memory,used=usage?.used_memory,cpu=usage?.cpu;
  if(!Number.isSafeInteger(total)||total<=0||!Number.isSafeInteger(used)||used<0||used>total||typeof cpu!=="number"||!Number.isFinite(cpu)||cpu<0||cpu>100)return {allowed:false,reason:"telemetry_unavailable"};
  const freeMiB=total-used,reserveMiB=Math.max(2048,Math.ceil(total*0.20));
  if(freeMiB<reserveMiB)return {allowed:false,reason:"memory_headroom",freeMiB,reserveMiB};
  if(cpu>=80)return {allowed:false,reason:"cpu_load",freeMiB,reserveMiB};
  return {allowed:true,reason:"admitted",freeMiB,reserveMiB};
}
export {admitEmbeddingUsage};
