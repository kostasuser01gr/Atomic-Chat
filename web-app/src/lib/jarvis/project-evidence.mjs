// Read-only retrieval over every eligible returned project message. No model or network calls here.
function normalize(s){return s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ς/g,"σ")}
function tokens(s){return [...new Set(normalize(s).match(/[\p{L}\p{N}]+/gu)??[])]}
function selectProjectThreads(projectIds,threads){
  if(!(projectIds instanceof Set)||!Array.isArray(threads))throw Error("Invalid project scope");
  const unique=new Map();
  for(const t of threads){if(t&&typeof t.id==="string"&&t.id&&t.id!=="temporary-chat"&&projectIds.has(t.metadata?.project?.id)&&!unique.has(t.id))unique.set(t.id,t)}
  return [...unique.values()].sort((a,b)=>(Number(b.updated)||0)-(Number(a.updated)||0)||(a.id<b.id?-1:a.id>b.id?1:0));
}
function excerptFor(raw,first,length){
  // Map normalized UTF-16 offsets back to original source offsets. Compatibility
  // characters and combining marks can change lengths during normalization.
  let normalizedOffset=0,rawOffset=0,startMatch=null,endMatch=null;
  for(const char of raw){
    const n=normalize(char).length;
    if(startMatch===null&&normalizedOffset+n>first)startMatch=rawOffset;
    if(normalizedOffset+n>=first+length){endMatch=rawOffset+char.length;break}
    normalizedOffset+=n;rawOffset+=char.length;
  }
  if(startMatch===null)startMatch=0;
  if(endMatch===null)endMatch=raw.length;
  let start=Math.max(0,startMatch-70),end=Math.min(raw.length,Math.max(start+360,endMatch+70));
  // Do not split a surrogate pair in the displayed excerpt.
  if(start>0&&/[\uDC00-\uDFFF]/.test(raw[start]))start--;
  if(end<raw.length&&/[\uDC00-\uDFFF]/.test(raw[end]))end++;
  return (start?"…":"")+raw.slice(start,end)+(end<raw.length?"…":"");
}
function messageEvidence(thread,m,terms){
  if(!m||m.thread_id!==thread.id||typeof m.id!=="string"||!m.id||m.status!=="ready"||!["user","assistant"].includes(m.role)||!Array.isArray(m.content))return null;
  const raw=m.content.filter(part=>part?.type==="text"&&typeof part.text?.value==="string").map(part=>part.text.value).join("\n");
  const normalized=normalize(raw);
  const hits=terms.map(term=>({term,index:normalized.indexOf(term)})).filter(hit=>hit.index>=0);
  if(!hits.length)return null;
  hits.sort((a,b)=>a.index-b.index||b.term.length-a.term.length);
  const first=hits[0];
  return {threadId:thread.id,threadTitle:typeof thread.title==="string"?thread.title:thread.id,messageId:m.id,role:m.role,excerpt:excerptFor(raw,first.index,first.term.length),score:hits.length,createdAt:Number(m.created_at)||0};
}
function searchProjectEvidence(projectId,threads,query,fetchMessages,signal,onProgress){
  if(typeof projectId!=="string"||!projectId)return Promise.reject(Error("Invalid project scope"));
  return scanEvidence(new Set([projectId]),threads,query,fetchMessages,signal,onProgress,Infinity);
}
function searchOrdinaryProjectEvidence(projectIds,threads,query,fetchMessages,signal,onProgress){
  if(!Array.isArray(projectIds)||projectIds.some(id=>typeof id!=="string"||!id))return Promise.reject(Error("Invalid project scope"));
  return scanEvidence(new Set(projectIds),threads,query,fetchMessages,signal,onProgress,120);
}
async function scanEvidence(projectIds,threads,query,fetchMessages,signal,onProgress,limit){
  if(typeof query!=="string")throw Error("Invalid search query");
  const terms=tokens(query);if(!terms.length)throw Error("Enter a search term");
  const eligible=selectProjectThreads(projectIds,threads);
  const selected=eligible.slice(0,limit),rows=[];let failed=0,empty=0,scanned=0,examined=0;
  const active=()=>{if(signal?.aborted)throw Error("Search cancelled")};
  for(const thread of selected){
    active();
    let messages;
    try{messages=await fetchMessages(thread.id,thread.metadata.project.id)}catch{active();failed++;onProgress?.({scannedThreads:scanned,failedThreads:failed,eligibleThreads:selected.length});continue}
    active();
    if(!Array.isArray(messages)){failed++;onProgress?.({scannedThreads:scanned,failedThreads:failed,eligibleThreads:selected.length});continue}
    scanned++;if(messages.length===0)empty++;
    const seen=new Set();
    for(const m of messages){
      active();examined++;
      const row=messageEvidence(thread,m,terms);if(row&&!seen.has(row.messageId)){seen.add(row.messageId);rows.push({...row,projectId:thread.metadata.project.id})}
    }
    onProgress?.({scannedThreads:scanned,failedThreads:failed,eligibleThreads:selected.length});
  }
  active();
  rows.sort((a,b)=>b.score-a.score||b.createdAt-a.createdAt||(a.threadId<b.threadId?-1:a.threadId>b.threadId?1:a.messageId<b.messageId?-1:a.messageId>b.messageId?1:0));
  return {results:rows,totalMatches:rows.length,eligibleThreads:selected.length,scannedThreads:scanned,failedThreads:failed,emptyThreads:empty,examinedMessages:examined,omittedThreads:eligible.length-selected.length};
}
export {searchProjectEvidence,searchOrdinaryProjectEvidence};
