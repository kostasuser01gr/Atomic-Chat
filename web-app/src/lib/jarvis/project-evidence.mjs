// Bounded, read-only project evidence retrieval. No network or model calls.
const MAX_THREADS=12, MAX_MESSAGES=100, MAX_TEXT=16000, MAX_RESULTS=20, MAX_QUERY=200;
function normalize(s){return s.normalize("NFKD").replace(/\p{M}/gu,"").toLowerCase().replace(/ς/g,"σ")}
function tokens(s){return [...new Set(normalize(s).match(/[\p{L}\p{N}]+/gu)??[])].slice(0,12)}
function selectProjectThreads(projectId,threads){
  if(typeof projectId!=="string"||!projectId||!Array.isArray(threads))throw new Error("Invalid project scope");
  const unique=new Map();
  for(const t of threads){if(t&&typeof t.id==="string"&&t.id&&t.id!=="temporary-chat"&&t.metadata?.project?.id===projectId&&!unique.has(t.id))unique.set(t.id,t)}
  const ordered=[...unique.values()].sort((a,b)=>(Number(b.updated)||0)-(Number(a.updated)||0)||(a.id<b.id?-1:a.id>b.id?1:0));
  return {threads:ordered.slice(0,MAX_THREADS),total:ordered.length}
}
function messageEvidence(thread,m,terms){
  if(!m||m.thread_id!==thread.id||typeof m.id!=="string"||!m.id||m.status!=="ready"||!["user","assistant"].includes(m.role)||!Array.isArray(m.content))return null;
  let raw="";
  for(const part of m.content.slice(0,50)){if(part?.type==="text"&&typeof part.text?.value==="string"){raw+=(raw?"\n":"")+part.text.value.slice(0,MAX_TEXT-raw.length);if(raw.length>=MAX_TEXT)break}}
  raw=raw.slice(0,MAX_TEXT);const normalized=normalize(raw);
  const hits=terms.filter(t=>normalized.includes(t));if(!hits.length)return null;
  const first=Math.min(...hits.map(t=>normalized.indexOf(t)));
  const start=Math.max(0,Math.min(first-70,raw.length-1));
  const excerpt=(start?"…":"")+raw.slice(start,start+360)+(start+360<raw.length?"…":"");
  return {threadId:thread.id,threadTitle:typeof thread.title==="string"?thread.title.slice(0,160):thread.id,messageId:m.id,role:m.role,excerpt,score:hits.length,createdAt:Number(m.created_at)||0}
}
async function searchProjectEvidence(projectId,threads,query,fetchMessages,signal){
  if(typeof query!=="string"||query.length>MAX_QUERY)throw new Error("Search query must be at most 200 characters");
  const terms=tokens(query);if(!terms.length)throw new Error("Enter a search term");
  const selected=selectProjectThreads(projectId,threads);const rows=[];let failed=0,empty=0,limited=0,scanned=0;
  for(const thread of selected.threads){
    if(signal?.aborted)throw new Error("Search cancelled");
    let messages;try{messages=await fetchMessages(thread.id)}catch{failed++;continue}
    if(signal?.aborted)throw new Error("Search cancelled");
    if(!Array.isArray(messages)){failed++;continue}
    scanned++;if(messages.length===0)empty++;
    if(messages.length>MAX_MESSAGES)limited++;
    const seen=new Set();
    for(const m of messages.slice(-MAX_MESSAGES)){const row=messageEvidence(thread,m,terms);if(row&&!seen.has(row.messageId)){seen.add(row.messageId);rows.push(row)}}
  }
  rows.sort((a,b)=>b.score-a.score||b.createdAt-a.createdAt||(a.threadId<b.threadId?-1:a.threadId>b.threadId?1:a.messageId<b.messageId?-1:a.messageId>b.messageId?1:0));
  return {results:rows.slice(0,MAX_RESULTS),totalMatches:rows.length,eligibleThreads:selected.total,scannedThreads:scanned,failedThreads:failed,emptyThreads:empty,limitedThreads:limited,threadLimit:MAX_THREADS,messageLimit:MAX_MESSAGES}
}
export { searchProjectEvidence };
