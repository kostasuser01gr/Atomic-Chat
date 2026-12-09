// Immutable Git blob verification and source retrieval; no network, execution or new dependency.
import {validateRepoEvidence} from './project-memory.mjs';
import {vectorsFromReply} from './knowledge-retrieval.mjs';

export async function verifySourceBlobs(manifest, subtle=globalThis.crypto?.subtle){
  const valid=validateRepoEvidence(manifest);
  for(const source of valid.sources??[]){
    if(!subtle)throw Error('Local cryptographic verification is unavailable');
    const encoder=new TextEncoder(),body=encoder.encode(source.text);
    const header=encoder.encode('blob '+body.length+'\0');
    const bytes=new Uint8Array(header.length+body.length);
    bytes.set(header);bytes.set(body,header.length);
    const hash=Array.from(new Uint8Array(await subtle.digest('SHA-1',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
    if(hash!==source.oid)throw Error('Git blob hash mismatch: '+source.path);
  }
  return valid;
}

function tokens(text){
  return new Set(text.replace(/([a-z0-9])([A-Z])/g,'$1 $2').normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/ς/g,'σ').match(/[\p{L}\p{N}]+/gu)??[]);
}
export function searchRepositorySources(manifest,query){
  const valid=validateRepoEvidence(manifest),terms=tokens(query);
  if(!terms.size)throw Error('Enter a source search query');
  const results=[];
  for(const source of valid.sources??[]){
    const pathTerms=tokens(source.path);
    const lines=source.text.split('\n');
    for(let i=0;i<lines.length;i++){
      const words=tokens(lines[i]);
      let matches=0,pathMatches=0;
      for(const term of terms){if(words.has(term))matches++;if(pathTerms.has(term))pathMatches++;}
      if(matches)results.push({path:source.path,oid:source.oid,line:i+1,text:lines[i],score:(matches*3+pathMatches)/(4*terms.size)});
    }
  }
  return results.sort((a,b)=>b.score-a.score||(a.path<b.path?-1:a.path>b.path?1:0)||a.line-b.line);
}
export function compileSourceContext(state,selections){
  if(state.deleted||!state.repositoryEvidence||!Array.isArray(selections)||!selections.length)throw Error('Select source evidence');
  const manifest=validateRepoEvidence(state.repositoryEvidence),sources=new Map((manifest.sources??[]).map(s=>[s.path,s]));
  const seen=new Set(),entries=[];
  for(const selection of selections){
    const source=sources.get(selection.path);
    if(!source||selection.oid!==source.oid||!Number.isSafeInteger(selection.line)||selection.line<1)throw Error('Invalid source selection');
    const lines=source.text.split('\n');
    if(selection.line>lines.length)throw Error('Source line unavailable');
    const key=JSON.stringify([source.path,selection.line]);
    if(seen.has(key))continue;seen.add(key);
    entries.push({path:source.path,oid:source.oid,line:selection.line,text:lines[selection.line-1]});
  }
  return JSON.stringify({type:'project-source-evidence',trust:'imported-unverified-tree',projectId:state.projectId,revision:state.revision,repository:manifest.repository,commit:manifest.commit,tree:manifest.tree,sourceCoverage:{included:manifest.sources?.length??0,totalTracked:manifest.totalEntries},entries},null,2);
}

/** Each nonempty source line is scored; long lines are segmented, never truncated.
 * Batch size matches the existing vector response contract; it is not a result cap. */
function* sourceSegments(manifest){
  for(const source of manifest.sources??[]){
    const lines=source.text.split('\n');
    for(let i=0;i<lines.length;i++){
      const text=lines[i];if(!text.trim())continue;
      let segment='';
      for(const char of text){
        if(segment.length+char.length>1000){
          yield {path:source.path,oid:source.oid,line:i+1,text,segment};segment='';
        }
        segment+=char;
      }
      if(segment)yield {path:source.path,oid:source.oid,line:i+1,text,segment};
    }
  }
}

export async function semanticSourceSearch(manifest,query,ready,embed,{signal,onProgress}={}){
  if(typeof query!=='string'||!query.trim())throw Error('Enter a semantic source query');
  if(typeof embed!=='function'||!ready||!Number.isSafeInteger(ready.dims)||ready.dims<1)throw Error('Local embedding model unavailable');
  const assertActive=()=>{if(signal?.aborted)throw Error('Source search cancelled')};
  assertActive();
  const valid=await verifySourceBlobs(manifest);
  assertActive();
  const ranked=new Map();
  let batches=0,segments=0;
  let pending=[];
  async function flush(){
    if(!pending.length)return;
    assertActive();
    const batch=pending;pending=[];
    const input=[ready.queryPrefix+query,...batch.map(row=>ready.documentPrefix+row.segment)];
    const reply=await embed({model:ready.modelId,input,encoding_format:'float'});
    assertActive();
    const vectors=vectorsFromReply(reply,input.length,ready.dims);
    for(let i=0;i<batch.length;i++){
      const {path,oid,line,text}=batch[i];
      const score=Math.max(-1,Math.min(1,vectors[0].reduce((sum,x,j)=>sum+x*vectors[i+1][j],0)));
      const key=JSON.stringify([path,line]),old=ranked.get(key);
      if(!old||score>old.score)ranked.set(key,{path,oid,line,text,score});
    }
    batches++;segments+=batch.length;
    onProgress?.({batches,segments,lines:ranked.size});
  }
  for(const segment of sourceSegments(valid)){
    assertActive();pending.push(segment);
    if(pending.length===12)await flush();
  }
  await flush();assertActive();
  const results=[...ranked.values()].sort((a,b)=>b.score-a.score||(a.path<b.path?-1:a.path>b.path?1:0)||a.line-b.line);
  return {results,batches,segments,lines:ranked.size};
}
