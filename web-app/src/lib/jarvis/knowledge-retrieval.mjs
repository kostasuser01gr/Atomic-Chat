// Bounded lexical, local embedding and one-hop graph retrieval. No I/O here.
function norm(s){return s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ς/g,"σ")}

function words(s){return [...new Set(norm(s).match(/[\p{L}\p{N}]+/gu)??[])].slice(0,20)}

function order(a,b){return b.score-a.score||b.updatedAt-a.updatedAt||(a.id<b.id?-1:a.id>b.id?1:0)}

function rankNotes(state,query){
  if(typeof query!=="string"||query.length>200||!words(query).length)throw Error("Enter a search query of 1–200 characters.");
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

function graphExpand(state,ranked,limit=12){
  const direct=ranked.filter(x=>x.score>0).sort(order).slice(0,8),by=new Map(ranked.map(x=>[x.id,x])),results=new Map(direct.map(x=>[x.id,{...x,via:[]}]));
  for(const seed of direct){
    for(const edge of state.links){
      if(edge.from!==seed.id&&edge.to!==seed.id)continue;
      const target=edge.from===seed.id?edge.to:edge.from, row=by.get(target);
      if(!row)continue;
      const ref={from:edge.from,to:edge.to,relation:edge.relation};
      const found=results.get(target);
      if(found){if(found.via.length<4&&!found.via.some(x=>x.from===ref.from&&x.to===ref.to&&x.relation===ref.relation))found.via.push(ref)}
      else results.set(target,{...row,score:Math.max(row.score,seed.score*0.35),via:[ref]});
    }
  }
  return [...results.values()].sort(order).slice(0,limit);
}

function prepareSemantic(state,query){
  const ranked=rankNotes(state,query);
  const candidates=ranked.slice(0,12);
  return {ranked,candidateIds:candidates.map(x=>x.id),inputs:[query,...candidates.map(x=>{const n=state.notes.find(n=>n.id===x.id);return (n.title+"\n"+n.body).slice(0,1000)})]};
}

function combineSemantic(state,query,reply,dims){
  const {ranked,candidateIds,inputs}=prepareSemantic(state,query);
  const vectors=vectorsFromReply(reply,inputs.length,dims);
  const candidateScores=new Map(candidateIds.map((id,i)=>[id,Math.max(-1,Math.min(1,vectors[0].reduce((sum,x,j)=>sum+x*vectors[i+1][j],0)))]));
  const merged=ranked.map(row=>{
    const semantic=candidateScores.get(row.id);
    // Negative or near-zero similarities never create semantic matches.
    const semanticScore=semantic===undefined?0:Math.max(0,(semantic-0.2)/0.8);
    return {...row,semantic:semantic??null,score:row.lexical*0.55+semanticScore*0.45};
  });
  return {results:graphExpand(state,merged),embeddedNotes:candidateIds.length,eligibleNotes:state.notes.length};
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

function buildEmbeddingInput(state,query,ready){const p=prepareSemantic(state,query);return {model:ready.modelId,input:p.inputs.map((s,i)=>(i===0?ready.queryPrefix:ready.documentPrefix)+s),encoding_format:"float"}}
let embeddingLease=false;
function acquireEmbeddingLease(){
  if(embeddingLease)return null;
  embeddingLease=true;
  let released=false;
  return ()=>{if(!released){released=true;embeddingLease=false}};
}
export {rankNotes,graphExpand,prepareSemantic,combineSemantic,vectorsFromReply,readyEmbedding,sameEmbedding,buildEmbeddingInput,acquireEmbeddingLease};
