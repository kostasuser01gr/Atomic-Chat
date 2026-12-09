// Frontend admission only; native command independently pins the exact session.
const PROVIDERS=new Set(["llamacpp-upstream","llamacpp","atomic-prism"]);
function admitLocalTarget(providerName,provider,model){
  if(!PROVIDERS.has(providerName)||provider?.provider!==providerName||provider.custom_endpoint||provider.account_remote||!model||typeof model.id!=="string"||!model.id||model.id.length>512||model.missing||model.embedding||model.decision||!Number.isSafeInteger(model.sizeBytes)||model.sizeBytes<=0||model.sizeBytes>8_000_000_000)return null;
  return {provider:providerName,modelId:model.id,sizeBytes:model.sizeBytes};
}
function sameTarget(a,b){return !!a&&!!b&&a.provider===b.provider&&a.modelId===b.modelId&&a.sizeBytes===b.sizeBytes}
function validAnswer(reply,target){
  return !!reply&&reply.provider===target.provider&&reply.model_id===target.modelId&&typeof reply.text==="string"&&reply.text.trim().length>0&&reply.text.length<=16384&&["stop","length"].includes(reply.finish_reason);
}
export {admitLocalTarget,sameTarget,validAnswer};
