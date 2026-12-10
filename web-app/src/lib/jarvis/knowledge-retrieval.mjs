import { adaptivePolicy, canRecoverSearch } from "./adaptive-project.mjs";
// Bounded lexical, local embedding and one-hop graph retrieval. No I/O here.
function norm(s){return s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ς/g,"σ")}

function words(s){return [...new Set(norm(s).match(/[\p{L}\p{N}]+/gu)??[])]}

function order(a,b){return b.score-a.score||b.updatedAt-a.updatedAt||(a.id<b.id?-1:a.id>b.id?1:0)}

function rankNotes(state,query){
  if(typeof query!=="string"||!words(query).length)throw Error("Enter a search query.");
  if(state.deleted)throw Error("Project memory was deleted.");
  const terms=words(query);
  return state.notes.map(note=>{
    const title=new Set(words(note.title)),body=new Set(norm(note.body).match(/[\p{L}\p{N}]+/gu)??[]);
    const lexical=terms.reduce((score,t)=>score+(title.has(t)?3:0)+(body.has(t)?1:0),0)/(4*terms.length);
    return {id:note.id,lexical,semantic:null,score:lexical,via:[],updatedAt:note.updatedAt};
  }).sort(order);
}

function vectorsFromReply(reply,count,dims){
  if(!Number.isSafeInteger(count)||count<1||count>13||!Number.isSafeInteger(dims)||dims<1||dims>4096||reply?.status!==200||!Array.isArray(reply.body?.data)||reply.body.data.length!==count)throw Error("Invalid local embedding response");
  const out=Array(count);
  for(const entry of reply.body.data){
    if(!Number.isSafeInteger(entry?.index)||entry.index<0||entry.index>=count||out[entry.index]||!Array.isArray(entry.embedding)||entry.embedding.length!==dims||entry.embedding.some(x=>typeof x!=="number"||!Number.isFinite(x)||Math.abs(x)>1e6))throw Error("Invalid embedding vector");
    const magnitude=Math.hypot(...entry.embedding);if(!Number.isFinite(magnitude)||magnitude===0)throw Error("Invalid embedding magnitude");
    out[entry.index]=entry.embedding.map(x=>x/magnitude);
  }
  return out;
}

function graphExpand(state,ranked,limit=Infinity){
  const direct=ranked.filter(x=>x.score>0).sort(order),by=new Map(ranked.map(x=>[x.id,x])),results=new Map(direct.map(x=>[x.id,{...x,via:[]}]));
  const adjacency=new Map(),seenVia=new Map();
  for(const edge of state.links){
    for(const id of [edge.from,edge.to]){
      if(!adjacency.has(id))adjacency.set(id,[]);
      adjacency.get(id).push(edge);
    }
  }
  for(const seed of direct){
    for(const edge of adjacency.get(seed.id)??[]){
      const target=edge.from===seed.id?edge.to:edge.from,row=by.get(target);
      if(!row)continue;
      let found=results.get(target);
      if(!found){found={...row,score:Math.max(row.score,seed.score*0.35),via:[]};results.set(target,found)}
      const key=JSON.stringify([edge.from,edge.relation,edge.to]);
      if(!seenVia.has(target))seenVia.set(target,new Set());
      if(!seenVia.get(target).has(key)){
        seenVia.get(target).add(key);found.via.push({from:edge.from,to:edge.to,relation:edge.relation});
      }
    }
  }
  return [...results.values()].sort(order).slice(0,limit);
}

// A deterministic fault simulation, not an actual provider failure.
function previewSearchRecovery(state,query,signal){
  signal?.throwIfAborted();
  const candidates=graphExpand(state,rankNotes(state,query));
  const adaptation=state.adaptation??{policy:adaptivePolicy(state),rules:[]};
  const scenario=searchRecovery=>({...state,adaptation:{...adaptation,policy:{...adaptation.policy,searchRecovery}}});
  const evaluate=mode=>canRecoverSearch(scenario(mode),signal)?
    {outcome:"lexical",matches:candidates.length}:{outcome:"stopped",matches:0};
  return {without:evaluate("off"),with:evaluate("lexical"),current:adaptivePolicy(state).searchRecovery};
}

function* noteSegments(state,ranked){
  const byId=new Map(state.notes.map(note=>[note.id,note]));
  for(const row of ranked){
    const note=byId.get(row.id);
    let segment='';
    for(const char of note.title+'\n'+note.body){
      if(segment.length+char.length>1000){yield {id:note.id,text:segment};segment=''}
      segment+=char;
    }
    if(segment)yield {id:note.id,text:segment};
  }
}

async function semanticMemorySearch(state,query,ready,embed,{signal,onProgress}={}){
  const ranked=rankNotes(state,query),scores=new Map();
  if(!ready||typeof embed!=='function')throw Error('Local embeddings unavailable');
  const active=()=>{if(signal?.aborted)throw Error('Memory search cancelled')};
  let batch=[],segments=0;
  async function flush(){
    if(!batch.length)return;
    active();
    const items=batch;batch=[];
    const input=[ready.queryPrefix+query,...items.map(item=>ready.documentPrefix+item.text)];
    const reply=await embed({model:ready.modelId,input,encoding_format:'float'});
    active();
    const vectors=vectorsFromReply(reply,input.length,ready.dims);
    for(let i=0;i<items.length;i++){
      const similarity=Math.max(-1,Math.min(1,vectors[0].reduce((sum,x,j)=>sum+x*vectors[i+1][j],0)));
      const previous=scores.get(items[i].id);
      if(previous===undefined||similarity>previous)scores.set(items[i].id,similarity);
    }
    segments+=items.length;onProgress?.({embeddedNotes:scores.size,eligibleNotes:state.notes.length,segments});
  }
  for(const item of noteSegments(state,ranked)){
    active();batch.push(item);if(batch.length===12)await flush();
  }
  await flush();active();
  const merged=ranked.map(row=>{
    const semantic=scores.get(row.id);
    const semanticScore=semantic===undefined?0:Math.max(0,(semantic-0.2)/0.8);
    return {...row,semantic:semantic??null,score:row.lexical*0.55+semanticScore*0.45};
  });
  return {results:graphExpand(state,merged),embeddedNotes:scores.size,eligibleNotes:state.notes.length,segments};
}

function readyEmbedding(status,catalog){
  if(!status||status.state!=="ready"||status.enabled!==true||!status.model_id||!Number.isSafeInteger(status.pid)||status.pid<=0||!status.modalities?.includes("text")||!Number.isSafeInteger(status.dims)||status.dims<1||status.dims>4096)return null;
  const model=catalog.find(m=>m.id===status.model_id);
  if(!model||model.engine!=="llamacpp-upstream"||model.dims!==status.dims||!model.modalities.includes("text")||!Array.isArray(model.files)||!model.files.length)return null;
  const bytes=model.files.reduce((sum,f)=>sum+(Number.isSafeInteger(f.bytes)&&f.bytes>0?f.bytes:Infinity),0);
  if(bytes>8_000_000_000)return null;
  const q=model.prompts?.query??"",d=model.prompts?.document??"";
  if(typeof q!=="string"||typeof d!=="string"||q.length>512||d.length>512)return null;
  return {modelId:status.model_id,pid:status.pid,since:status.since,dims:status.dims,queryPrefix:q,documentPrefix:d,declaredBytes:bytes};
}

function sameEmbedding(a,b){return !!a&&!!b&&a.modelId===b.modelId&&a.pid===b.pid&&a.since===b.since&&a.dims===b.dims&&a.queryPrefix===b.queryPrefix&&a.documentPrefix===b.documentPrefix}

let embeddingLease=false;
function acquireEmbeddingLease(){
  if(embeddingLease)return null;
  embeddingLease=true;
  let released=false;
  return ()=>{if(!released){released=true;embeddingLease=false}};
}
export {rankNotes,graphExpand,previewSearchRecovery,semanticMemorySearch,vectorsFromReply,readyEmbedding,sameEmbedding,acquireEmbeddingLease};
