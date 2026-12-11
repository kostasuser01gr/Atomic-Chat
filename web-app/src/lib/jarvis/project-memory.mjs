import { changeTask, validateTasks } from "./project-tasks.mjs";
import { changeCanvas, validateCanvas } from "./project-canvas.mjs";
import { checkSourceReview, normalizeSourceReview, previewSourceImport } from "./source-intake.mjs";
import { activeAdaptiveRules, changeAdaptation, validateAdaptation } from "./adaptive-project.mjs";
// Local, explicitly curated project memory. No network or model calls.
const KINDS=["fact","decision","procedure","failure","goal"], RELATIONS=["supports","depends_on","supersedes","contradicts"];
function scope(value){if(typeof value!=="string"||!value.trim()||value.length>200)throw Error("Invalid project ID");return value}

function clean(value,max,label){if(typeof value!=="string"||!value.trim()||value.length>max)throw Error("Invalid "+label);return value.trim()}

function empty(projectId){return {projectId:scope(projectId),revision:0,deleted:false,notes:[],links:[]}}

function normalizeCheckpoint(value){
  if(!value||typeof value!=="object"||Array.isArray(value))throw Error("Invalid checkpoint");
  const required=(key,max)=>{const v=value[key];if(typeof v!=="string"||!v.trim()||v.length>max)throw Error("Invalid "+key);return v.trim()};
  const optional=(key,max)=>{const v=value[key];if(typeof v!=="string"||v.length>max)throw Error("Invalid "+key);return v.trim()};
  const goal=required("goal",300),completed=optional("completed",1200),blockers=optional("blockers",600),next=optional("next",600),repository=optional("repository",200),commit=optional("commit",64),evidence=optional("evidence",400);
  if(!["active","blocked","complete"].includes(value.status))throw Error("Invalid checkpoint status");
  if(value.status!=="complete"&&!next)throw Error("Next action is required");
  if(value.status==="blocked"&&!blockers)throw Error("Blocker is required");
  if(value.status==="complete"&&(!completed||!evidence||blockers||next))throw Error("Completion requires evidence reference, completed work and no remaining actions");
  if(Boolean(repository)!==Boolean(commit)||repository&&!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repository)||commit&&!/^[0-9a-f]{40}$/i.test(commit))throw Error("Use repository owner/name and full 40-character commit SHA together");
  return {goal,completed,blockers,next,repository,commit:commit.toLowerCase(),evidence,status:value.status};
}

function checkpointRecord(value,now,previous){
  if(!Number.isFinite(now))throw Error("Invalid timestamp");
  return {...normalizeCheckpoint(value),source:"manual",updatedAt:Math.max(now,previous?.updatedAt??0)};
}

function validateCheckpoint(value){
  const normalized=normalizeCheckpoint(value);
  if(value.source!=="manual"||!Number.isFinite(value.updatedAt)||Object.keys(normalized).some(key=>value[key]!==normalized[key]))throw Error("Invalid stored checkpoint");
  return value;
}

function validateRepoEvidence(input){
  if(!input||typeof input!=="object"||Array.isArray(input)||input.schema!=="jarvis.git-tree.v1"||typeof input.repository!=="string"||input.repository.length>200||!/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(input.repository)||typeof input.commit!=="string"||!/^[0-9a-f]{40}$/.test(input.commit)||typeof input.tree!=="string"||!/^[0-9a-f]{40}$/.test(input.tree)||!Array.isArray(input.entries)||!Number.isSafeInteger(input.totalEntries)||input.totalEntries<input.entries.length||input.truncated!==(input.totalEntries>input.entries.length))throw Error("Invalid repository evidence manifest");
  const paths=new Set();
  const entries=input.entries.map(entry=>{
    if(!entry||typeof entry.path!=="string"||!entry.path||entry.path.length>512||/[\u0000-\u001f\u007f\\]/.test(entry.path)||entry.path.split("/").some(part=>!part||part==="."||part==="..")||paths.has(entry.path)||typeof entry.oid!=="string"||!/^[0-9a-f]{40}$/.test(entry.oid)||!["100644","100755","120000","160000"].includes(entry.mode)||entry.type!==(entry.mode==="160000"?"commit":"blob"))throw Error("Invalid Git tree entry");
    paths.add(entry.path);return {path:entry.path,oid:entry.oid,mode:entry.mode,type:entry.type};
  });
  const manifest={schema:input.schema,repository:input.repository,commit:input.commit,tree:input.tree,totalEntries:input.totalEntries,truncated:input.truncated,entries};
  if(input.sources!==undefined){
    if(!Array.isArray(input.sources))throw Error("Invalid source documents");
    const byPath=new Map(entries.map(entry=>[entry.path,entry])),seen=new Set();
    manifest.sources=input.sources.map(source=>{
      const entry=byPath.get(source?.path);
      if(!entry||!["100644","100755"].includes(entry.mode)||source.oid!==entry.oid||typeof source.text!=="string"||source.text.includes("\0")||seen.has(source.path))throw Error("Invalid source document");
      seen.add(source.path);return {path:source.path,oid:source.oid,text:source.text};
    });
  }
  return manifest;
}

async function verifySourceBlobs(manifest, subtle=globalThis.crypto?.subtle){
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

function compileRepositoryContext(state,paths,budget=Infinity){
  if(state.deleted||!state.repositoryEvidence||!Array.isArray(paths)||(budget!==Infinity&&(!Number.isSafeInteger(budget)||budget<1)))throw Error("Invalid repository context request");
  const manifest=validateRepoEvidence(state.repositoryEvidence),selected=[...new Set(paths)],byPath=new Map(manifest.entries.map(entry=>[entry.path,entry]));
  if(selected.some(path=>!byPath.has(path)))throw Error("Unknown repository path");
  const entries=[];
  const encode=()=>JSON.stringify({type:"project-repository-evidence",trust:"imported-unverified",projectId:state.projectId,revision:state.revision,repository:manifest.repository,commit:manifest.commit,tree:manifest.tree,sourceTruncated:manifest.truncated,entries},null,2);
  if(encode().length>budget)throw Error("Repository context budget too small");
  for(const path of selected){entries.push(byPath.get(path));if(budget!==Infinity&&encode().length>budget)entries.pop()}
  return {text:encode(),includedEntries:entries.length,omittedEntries:selected.length-entries.length};
}

function validateRepositoryGraph(manifest,input){
  const valid=validateRepoEvidence(manifest);
  const sources=new Map((valid.sources??[]).map(source=>[source.path,source]));
  if(!sources.size||!input||input.schema!=="jarvis.repository-graph.v1"||input.repository!==valid.repository||input.commit!==valid.commit||input.tree!==valid.tree||!Array.isArray(input.files)||input.files.length!==sources.size)throw Error("Invalid repository graph identity or coverage");
  const languages=new Set(["rust","typescript","tsx","javascript","python"]),kinds=new Set(["class","struct","enum","trait","interface","method","function","macro","type","module","constant"]),seen=new Set();
  const files=input.files.map(file=>{
    const source=sources.get(file?.path);
    if(!source||source.oid!==file.oid||seen.has(file.path))throw Error("Invalid repository graph source");
    seen.add(file.path);
    if(file.facts===null)return {path:file.path,oid:file.oid,facts:null};
    const facts=file.facts,lines=source.text.split('\n');
    if(!facts||!languages.has(facts.language)||typeof facts.syntax_errors!=="boolean"||!Array.isArray(facts.definitions)||!Array.isArray(facts.occurrences))throw Error("Invalid source facts");
    const normalize=(rows,definitions)=>{
      const keys=new Set();
      return rows.map(row=>{
        if(!row||typeof row.name!=="string"||!row.name||!Number.isSafeInteger(row.line)||row.line<1||row.line>lines.length||!lines[row.line-1].includes(row.name)||(definitions&&!kinds.has(row.kind)))throw Error("Invalid source fact location");
        const key=JSON.stringify([row.name,row.line,definitions?row.kind:null]);
        if(keys.has(key))throw Error("Duplicate source fact");keys.add(key);
        return definitions?{name:row.name,line:row.line,kind:row.kind}:{name:row.name,line:row.line};
      });
    };
    const normalized={language:facts.language,syntax_errors:facts.syntax_errors,definitions:normalize(facts.definitions,true),occurrences:normalize(facts.occurrences,false)};
    if(facts.imports!==undefined){
      if(!Array.isArray(facts.imports))throw Error("Invalid import facts");
      const seenImports=new Set();
      normalized.imports=facts.imports.map(row=>{
        if(!row||!["js-import","js-reexport","python-import","rust-use","rust-module"].includes(row.kind)||typeof row.text!=="string"||!row.text.trim()||!Number.isSafeInteger(row.line)||!Number.isSafeInteger(row.end_line)||row.line<1||row.end_line<row.line||row.end_line>lines.length||!lines.slice(row.line-1,row.end_line).join("\n").includes(row.text)||!(row.specifier===null||typeof row.specifier==="string"&&row.specifier.length>0&&row.text.includes(row.specifier)))throw Error("Invalid import fact location");
        const key=JSON.stringify([row.kind,row.text,row.line,row.end_line]);if(seenImports.has(key))throw Error("Duplicate import fact");seenImports.add(key);
        return {kind:row.kind,text:row.text,specifier:row.specifier,line:row.line,end_line:row.end_line};
      });
    }
    return {path:file.path,oid:file.oid,facts:normalized};
  });
  return {schema:input.schema,repository:input.repository,commit:input.commit,tree:input.tree,files};
}

function checkSnapshot(state,projectId){
  if(!state||state.projectId!==projectId||!Number.isSafeInteger(state.revision)||state.revision<0||typeof state.deleted!=="boolean"||!Array.isArray(state.notes)||!Array.isArray(state.links))throw Error("Invalid stored memory");
  const ids=new Set();
  for(const n of state.notes){if(!n||typeof n.id!=="string"||!n.id||n.id.length>200||ids.has(n.id)||!KINDS.includes(n.kind)||typeof n.title!=="string"||!n.title.trim()||typeof n.body!=="string"||!n.body.trim()||!Number.isFinite(n.createdAt)||!Number.isFinite(n.updatedAt)||n.updatedAt<n.createdAt||n.source!=="manual")throw Error("Invalid stored note");if(n.review!==undefined)checkSourceReview(n.review);ids.add(n.id)}
  const keys=new Set();
  for(const l of state.links){if(!l||!ids.has(l.from)||!ids.has(l.to)||l.from===l.to||!RELATIONS.includes(l.relation))throw Error("Invalid stored link");const k=JSON.stringify([l.from,l.relation,l.to]);if(keys.has(k))throw Error("Duplicate stored link");keys.add(k)}
  if(state.checkpoint!==undefined)validateCheckpoint(state.checkpoint);
  if(state.adaptation!==undefined)validateAdaptation(state.adaptation);
  if(state.canvas!==undefined)validateCanvas(state.canvas);
  if(state.tasks!==undefined)validateTasks(state.tasks);
  if(state.repositoryEvidence!==undefined){validateRepoEvidence(state.repositoryEvidence);if(state.repositoryEvidence.source!=="imported-unverified"||!Number.isFinite(state.repositoryEvidence.importedAt))throw Error("Invalid repository evidence provenance")}
  if(state.repositoryGraph!==undefined){if(!state.repositoryEvidence||state.repositoryGraph.source!=="local-derived"||!Number.isFinite(state.repositoryGraph.builtAt))throw Error("Invalid graph provenance");validateRepositoryGraph(state.repositoryEvidence,state.repositoryGraph)}
  if(state.deleted&&(state.tasks!==undefined||state.canvas!==undefined||state.adaptation!==undefined||state.notes.length||state.links.length||state.checkpoint!==undefined||state.repositoryEvidence!==undefined||state.repositoryGraph!==undefined))throw Error("Invalid deleted memory");
  return state
}

function change(state,expected,action,now,newId){
  checkSnapshot(state,state.projectId);
  if(state.deleted)throw Error("Project memory was deleted");
  if(state.revision!==expected){const conflict=Error("Memory changed in another window. Reload and retry.");conflict.name="ProjectMemoryConflictError";throw conflict;}
  if(!action||!Number.isFinite(now)||!Number.isSafeInteger(state.revision+1))throw Error("Invalid change");
  if(typeof action.type==="string"&&action.type.startsWith("task-")){
    return checkSnapshot({...state,revision:state.revision+1,tasks:changeTask(state.tasks??[],action,now,newId,state.notes)},state.projectId);
  }
  if(typeof action.type==="string"&&action.type.startsWith("canvas-")){
    return checkSnapshot({...state,revision:state.revision+1,canvas:changeCanvas(state.canvas??[],action,now,newId)},state.projectId);
  }
  if(typeof action.type==="string"&&action.type.startsWith("adaptive-")){
    return checkSnapshot({...state,revision:state.revision+1,adaptation:changeAdaptation(state,action,newId)},state.projectId);
  }
  if(action.type==="import-repository"){
    const next={...state,revision:state.revision+1,repositoryEvidence:{...validateRepoEvidence(action.manifest),source:"imported-unverified",importedAt:now}};
    delete next.repositoryGraph;return checkSnapshot(next,state.projectId);
  }
  if(action.type==="save-repository-graph"){
    if(!state.repositoryEvidence)throw Error("No repository evidence");
    return checkSnapshot({...state,revision:state.revision+1,repositoryGraph:{...validateRepositoryGraph(state.repositoryEvidence,action.graph),source:"local-derived",builtAt:now}},state.projectId);
  }
  if(action.type==="clear-repository"){
    if(!state.repositoryEvidence)throw Error("No repository evidence to clear");
    const next={...state,revision:state.revision+1};delete next.repositoryEvidence;delete next.repositoryGraph;return checkSnapshot(next,state.projectId);
  }
  if(action.type==="save-checkpoint")return checkSnapshot({...state,revision:state.revision+1,checkpoint:checkpointRecord(action.checkpoint,now,state.checkpoint)},state.projectId);
  if(action.type==="clear-checkpoint"){
    if(!state.checkpoint)throw Error("No checkpoint to clear");
    const next={...state,revision:state.revision+1};delete next.checkpoint;return checkSnapshot(next,state.projectId);
  }
  if(action.type==="import-source-ideas"){
    const rows=previewSourceImport(action.raw,state.notes), batch=clean(newId,190,"batch ID");
    const notes=rows.map(({title,body,review},i)=>({
      id:batch+":"+i,kind:"decision",title,body,review,source:"manual",createdAt:now,updatedAt:now,
    }));
    return checkSnapshot({...state,revision:state.revision+1,notes:[...state.notes,...notes]},state.projectId);
  }
  if(action.type==="save-source-idea"||action.type==="edit-source-idea"){
    const review=normalizeSourceReview(action.review);
    const previous=action.type==="edit-source-idea"?state.notes.find(n=>n.id===action.id&&n.review):null;
    if(action.type==="edit-source-idea"&&!previous)throw Error("Source note not found");
    const id=previous?.id??clean(newId,200,"note ID"),title=clean(action.title,Infinity,"title"),body=clean(action.body,Infinity,"note");
    if(state.notes.some(n=>n.id!==previous?.id&&n.review?.url===review.url&&n.title===title))throw Error("This source idea already exists");
    const note={id,kind:previous?.kind??"decision",title,body,source:"manual",createdAt:previous?.createdAt??now,updatedAt:Math.max(now,previous?.updatedAt??now),review};
    return checkSnapshot({...state,revision:state.revision+1,notes:previous?state.notes.map(n=>n.id===id?note:n):[...state.notes,note]},state.projectId);
  }
  let notes=state.notes.slice(),links=state.links.slice();
  const index=notes.findIndex(n=>n.id===action.id);
  if(action.type==="add"||action.type==="edit"){
    if(!KINDS.includes(action.kind))throw Error("Invalid memory category");
    const title=clean(action.title,Infinity,"title"),body=clean(action.body,Infinity,"note");
    if(action.type==="add"){
      const id=clean(newId,200,"note ID");if(notes.some(n=>n.id===id))throw Error("Duplicate note ID");
      notes.push({id,kind:action.kind,title,body,source:"manual",createdAt:now,updatedAt:now});
    }else{
      if(index<0)throw Error("Note not found");
      notes[index]={...notes[index],kind:action.kind,title,body,updatedAt:Math.max(now,notes[index].updatedAt)};
    }
  }else if(action.type==="remove"){
    if(index<0)throw Error("Note not found");
    notes.splice(index,1);links=links.filter(l=>l.from!==action.id&&l.to!==action.id);
  }else if(action.type==="link"||action.type==="unlink"){
    const {from,to,relation}=action;
    if(from===to||!notes.some(n=>n.id===from)||!notes.some(n=>n.id===to)||!RELATIONS.includes(relation))throw Error("Invalid memory relationship");
    const i=links.findIndex(l=>l.from===from&&l.to===to&&l.relation===relation);
    if(action.type==="link"){if(i>=0)throw Error("Relationship already exists");links.push({from,to,relation})}
    else{if(i<0)throw Error("Relationship not found");links.splice(i,1)}
  }else throw Error("Unknown memory change");
  return checkSnapshot({...state,revision:state.revision+1,notes,links},state.projectId)
}

function tombstone(state){
  checkSnapshot(state,state.projectId);if(state.deleted)return state;
  if(!Number.isSafeInteger(state.revision+1))throw Error("Memory revision limit reached");
  return {...empty(state.projectId),revision:state.revision+1,deleted:true}
}

function compileContext(state,selectedIds,budget=Infinity){
  checkSnapshot(state,state.projectId);
  if(state.deleted||!Array.isArray(selectedIds)||(budget!==Infinity&&(!Number.isSafeInteger(budget)||budget<1)))throw Error("Invalid preview request");
  const requested=new Set(selectedIds),byId=new Map(state.notes.map(note=>[note.id,note]));if([...requested].some(id=>!byId.has(id)))throw Error("Unknown selected note");
  const notes=[],links=[],preferences=[];
  const rules=activeAdaptiveRules(state);
  const encode=()=>JSON.stringify({type:"project-memory-data",projectId:state.projectId,revision:state.revision,notes,links,...(preferences.length?{preferences}:{})},null,2);
  if(encode().length>budget)throw Error("Preview budget too small");
  for(const id of requested){
    const note=byId.get(id);
    notes.push(note);if(budget!==Infinity&&encode().length>budget)notes.pop();
  }
  const included=new Set(notes.map(n=>n.id));
  const eligible=state.links.filter(l=>included.has(l.from)&&included.has(l.to));
  for(const link of eligible){links.push(link);if(budget!==Infinity&&encode().length>budget)links.pop()}
  for(const rule of rules){preferences.push(rule);if(budget!==Infinity&&encode().length>budget)preferences.pop()}
  return {text:encode(),includedNotes:notes.length,omittedNotes:requested.size-notes.length,omittedLinks:eligible.length-links.length,...(rules.length?{includedPreferences:preferences.length,omittedPreferences:rules.length-preferences.length}:{})}
}

function openMemoryDb(factory=globalThis.indexedDB){
  return new Promise((resolve,reject)=>{
    if(!factory){reject(Error("Local memory storage unavailable"));return}
    const request=factory.open("jarvis-project-memory-v1",1);let abandoned=false;
    request.onupgradeneeded=()=>{request.result.createObjectStore("projects",{keyPath:"projectId"})};
    request.onblocked=()=>{abandoned=true;reject(Error("Memory storage is blocked by another window"))};
    request.onerror=()=>reject(request.error??Error("Memory storage unavailable"));
    request.onsuccess=()=>{const db=request.result;if(abandoned){db.close();return}db.onversionchange=()=>db.close();resolve(db)};
  })
}

async function transact(projectId,mode,operation,factory){
  scope(projectId);
  const db=await openMemoryDb(factory);
  try{return await new Promise((resolve,reject)=>{
    const tx=db.transaction("projects",mode);const store=tx.objectStore("projects");let result,failure;
    tx.oncomplete=()=>resolve(result);
    tx.onabort=()=>reject(failure??tx.error??Error("Memory transaction aborted"));
    tx.onerror=()=>{failure??=tx.error};
    const request=store.get(projectId);
    request.onsuccess=()=>{
      try{
        const previous=request.result===undefined?empty(projectId):checkSnapshot(request.result,projectId);
        result=operation(previous);
        if(mode==="readwrite")store.put(result);
      }catch(error){failure=error;tx.abort()}
    };
  })}finally{db.close()}
}

function readProjectMemory(projectId,factory){return transact(projectId,"readonly",state=>state,factory)}

async function writeProjectMemory(projectId,expected,action,factory){
  const checked=action?.type==="import-repository"?{type:"import-repository",manifest:await verifySourceBlobs(action.manifest)}:action;
  return transact(projectId,"readwrite",state=>change(state,expected,checked,Date.now(),globalThis.crypto.randomUUID()),factory);
}

function purgeProjectMemory(projectId,factory=globalThis.indexedDB){
  if(!factory)return Promise.resolve();
  return transact(projectId,"readwrite",tombstone,factory).then(()=>undefined)
}
const PROJECT_BACKUP_MAX_BYTES=16*1024*1024;
const BACKUP_SCHEMA="jarvis.project-memory-backup.v1";
const BACKUP_FIELDS=new Set(["projectId","revision","deleted","notes","links","checkpoint","repositoryEvidence","repositoryGraph","adaptation","canvas","tasks"]);
function backupSnapshot(value){
  scope(value?.projectId);
  if(value.deleted||Object.keys(value).some(key=>!BACKUP_FIELDS.has(key)))throw Error("Unsupported backup state");
  return checkSnapshot(value,value.projectId);
}

async function backupDigest(payload){
  const bytes=new TextEncoder().encode(payload);
  if(bytes.length>PROJECT_BACKUP_MAX_BYTES)throw Error("Backup exceeds 16 MiB");
  const digest=await globalThis.crypto.subtle.digest("SHA-256",bytes);
  return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,"0")).join("");
}

async function exportProjectBackup(state){
  const payload=JSON.stringify(backupSnapshot(state));
  const sha256=await backupDigest(payload);
  const raw=JSON.stringify({schema:BACKUP_SCHEMA,sha256,payload});
  if(new TextEncoder().encode(raw).length>PROJECT_BACKUP_MAX_BYTES)throw Error("Backup exceeds 16 MiB");
  return raw;
}

async function inspectProjectBackup(raw){
  if(typeof raw!=="string"||raw.length>PROJECT_BACKUP_MAX_BYTES||new TextEncoder().encode(raw).length>PROJECT_BACKUP_MAX_BYTES)throw Error("Invalid backup size");
  const envelope=JSON.parse(raw);
  if(envelope?.schema!==BACKUP_SCHEMA||typeof envelope.payload!=="string"||!/^[a-f0-9]{64}$/.test(envelope.sha256??"")||Object.keys(envelope).length!==3)throw Error("Unsupported backup format");
  if(await backupDigest(envelope.payload)!==envelope.sha256)throw Error("Backup integrity check failed");
  const state=backupSnapshot(JSON.parse(envelope.payload));
  if(state.repositoryEvidence)await verifySourceBlobs(state.repositoryEvidence);
  return state;
}

async function restoreProjectBackup(projectId,raw,authorize,factory){
  scope(projectId);
  const source=await inspectProjectBackup(raw);
  if(typeof authorize!=="function")throw Error("Restore requires a project policy check");
  await authorize();
  return transact(projectId,"readwrite",state=>{
    if(state.deleted||state.revision!==0||state.notes.length||state.links.length||Object.keys(state).length!==Object.keys(empty(projectId)).length)throw Error("Restore requires empty project memory. Existing data was not overwritten.");
    return checkSnapshot({...source,projectId,revision:1},projectId);
  },factory);
}

export {PROJECT_BACKUP_MAX_BYTES,exportProjectBackup,inspectProjectBackup,restoreProjectBackup,KINDS,RELATIONS,empty,checkSnapshot,change,tombstone,compileContext,readProjectMemory,writeProjectMemory,purgeProjectMemory,validateRepoEvidence,verifySourceBlobs,compileRepositoryContext,validateRepositoryGraph};
