import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const fixtureSource='export const recovery = true;\n';
const fixtureOid=createHash('sha1').update('blob '+Buffer.byteLength(fixtureSource)+'\0').update(fixtureSource).digest('hex');
const profile=await mkdtemp(join(tmpdir(),'jarvis-recovery-'));
const module=await readFile(new URL('../web-app/src/lib/jarvis/project-memory.mjs',import.meta.url));
const tasks=await readFile(new URL('../web-app/src/lib/jarvis/project-tasks.mjs',import.meta.url));
const canvas=await readFile(new URL('../web-app/src/lib/jarvis/project-canvas.mjs',import.meta.url));
const intake=await readFile(new URL('../web-app/src/lib/jarvis/source-intake.mjs',import.meta.url));
const adaptive=await readFile(new URL('../web-app/src/lib/jarvis/adaptive-project.mjs',import.meta.url));
const storageModule=await readFile(new URL('../web-app/src/lib/jarvis/project-storage.mjs',import.meta.url));
const page=`<!doctype html><meta charset="utf-8"><script type="module">
import {readProjectMemory,writeProjectMemory,purgeProjectMemory} from '/memory.mjs';
import {readProjectState,commitProjectDeletion,recoverProjectDeletion} from '/storage.mjs';
const phase=new URL(location.href).searchParams.get('phase');
let n=0;const check=(condition,label)=>{if(!condition)throw Error(label);n++};
const manifest=${JSON.stringify({schema:"jarvis.git-tree.v1",repository:"example/demo",commit:"a".repeat(40),tree:"b".repeat(40),totalEntries:1,truncated:false,entries:[{path:"src/main.ts",oid:fixtureOid,mode:"100644",type:"blob"}],sources:[{path:"src/main.ts",oid:fixtureOid,text:fixtureSource}]})};
const checkpoint={goal:'Synthetic goal',completed:'Unit tests',blockers:'',next:'Run integration',repository:'example/demo',commit:'a'.repeat(40),evidence:'CI 42',status:'active'};
try{
 if(phase==='write'){
  const initial=await readProjectMemory('recovery-a');check(initial.revision===0,'initial');
  const note=await writeProjectMemory('recovery-a',0,{type:'add',kind:'fact',title:'Legacy',body:'Fixture'});
  const saved=await writeProjectMemory('recovery-a',1,{type:'save-checkpoint',checkpoint});
  check(saved.revision===2&&saved.notes[0].id===note.notes[0].id&&saved.checkpoint.source==='manual','atomic save');
  let hashRejected=false;
  try{await writeProjectMemory('recovery-a',2,{type:'import-repository',manifest:{...manifest,sources:[{...manifest.sources[0],text:'tampered'}]}})}catch{hashRejected=true}
  check(hashRejected&&(await readProjectMemory('recovery-a')).revision===2,'durable write rejects mismatched source hash without altering revision');
  const imported=await writeProjectMemory('recovery-a',2,{type:'import-repository',manifest});check(imported.revision===3&&imported.repositoryEvidence.commit===manifest.commit,'atomic manifest import');
  const graph={schema:'jarvis.repository-graph.v1',repository:manifest.repository,commit:manifest.commit,tree:manifest.tree,files:[{path:manifest.sources[0].path,oid:manifest.sources[0].oid,facts:{language:'typescript',syntax_errors:false,definitions:[{name:'recovery',line:1,kind:'constant'}],occurrences:[{name:'recovery',line:1}]}}]};
  const graphed=await writeProjectMemory('recovery-a',3,{type:'save-repository-graph',graph});
  check(graphed.revision===4&&graphed.repositoryGraph.source==='local-derived','durable repository graph save');
  const doc=await writeProjectMemory('recovery-a',4,{type:'canvas-create',title:'Draft',format:'markdown',body:'Original'});
  const edit=await writeProjectMemory('recovery-a',5,{type:'canvas-save',id:doc.canvas[0].id,base:1,body:'Revised'});
  check(edit.canvas[0].versions.length===2,'canvas version append');
  const task=await writeProjectMemory('tasks-a',0,{type:'task-create',title:'Fixture task',criterion:'Pin acceptance evidence'});
  const progressed=await writeProjectMemory('tasks-a',1,{type:'task-transition',id:task.tasks[0].id,base:1,status:'active',receipt:''});
  check(progressed.tasks[0].status==='active','task state persists before restart');
  const stored={state:{folders:[{id:'deletion-a',name:'Synthetic',updated_at:1},{id:'deletion-b',name:'Unrelated',updated_at:1}]},version:0};
  localStorage.setItem('deletion-fixture',JSON.stringify(stored));
  await writeProjectMemory('deletion-a',0,{type:'add',kind:'fact',title:'Retain until committed',body:'Synthetic'});
  await writeProjectMemory('deletion-b',0,{type:'add',kind:'fact',title:'Other project',body:'Synthetic'});
  const failing={getItem:key=>localStorage.getItem(key),setItem:()=>{throw Error('Synthetic storage failure')}};
  let rejected=false;try{commitProjectDeletion(failing,'deletion-fixture','deletion-a')}catch{rejected=true}
  check(rejected&&(await readProjectMemory('deletion-a')).notes.length===1&&readProjectState(localStorage,'deletion-fixture').state.folders.length===2,'failed deletion preserves actual memory');
  check(commitProjectDeletion(localStorage,'deletion-fixture','deletion-a')&&readProjectState(localStorage,'deletion-fixture').state.pendingMemoryPurges[0]==='deletion-a','durable removal journal');
  // Simulate process exit after project storage commit, before IndexedDB purge.
  check((await readProjectMemory('deletion-a')).notes.length===1,'memory preserved until recovery');
 }else if(phase==='recover'){
  const recovered=await readProjectMemory('recovery-a');
  check(recovered.revision===6&&recovered.checkpoint.goal===checkpoint.goal,'process restart recovery');
  check(recovered.notes[0].title==='Legacy'&&recovered.checkpoint.commit===checkpoint.commit,'note and provenance retention');
  check(recovered.repositoryEvidence.entries[0].oid===manifest.entries[0].oid&&recovered.repositoryEvidence.source==='imported-unverified','manifest restart retention');
  check(recovered.repositoryEvidence.sources[0].text===manifest.sources[0].text&&recovered.repositoryEvidence.sources[0].oid===manifest.sources[0].oid,'verified source persists across process restart');
  check(recovered.repositoryGraph.files[0].facts.definitions[0].name==='recovery'&&recovered.repositoryGraph.commit===manifest.commit,'repository graph persists across process restart');
  check((await readProjectMemory('recovery-b')).checkpoint===undefined,'project scope');
  const doc=recovered.canvas[0];
  check(doc.versions.map(v=>v.body).join()==='Original,Revised','canvas version history survives process restart');
  check((await readProjectMemory('recovery-b')).canvas===undefined,'canvas remains project scoped');
  const rollback=await writeProjectMemory('recovery-a',6,{type:'canvas-restore',id:doc.id,base:2,version:1});
  check(rollback.canvas[0].versions.map(v=>v.body).join()==='Original,Revised,Original','canvas restore is append-only');
  const taskState=await readProjectMemory('tasks-a');
  check(taskState.revision===2&&taskState.tasks[0].status==='active','task state survives restart');
  let rejected=false;try{await writeProjectMemory('tasks-a',2,{type:'task-transition',id:taskState.tasks[0].id,base:2,status:'done',receipt:''})}catch{rejected=true}
  check(rejected&&(await readProjectMemory('tasks-a')).revision===2,'task completion without evidence cannot change storage');
  await purgeProjectMemory('tasks-a');
  check((await readProjectMemory('tasks-a')).tasks===undefined,'project purge retires local task state');
  let stale=false;try{await writeProjectMemory('recovery-a',1,{type:'save-checkpoint',checkpoint})}catch{stale=true}
  check(stale,'stale revision');
  await purgeProjectMemory('recovery-a');
  const deleted=await readProjectMemory('recovery-a');check(deleted.deleted&&deleted.canvas===undefined&&deleted.checkpoint===undefined&&deleted.repositoryEvidence===undefined&&deleted.repositoryGraph===undefined&&deleted.notes.length===0,'purge checkpoint');
  check(readProjectState(localStorage,'deletion-fixture').state.pendingMemoryPurges.join()==='deletion-a','journal survives process restart');
  check(await recoverProjectDeletion(localStorage,'deletion-fixture','deletion-a',purgeProjectMemory),'restart cleanup executed');
  check((await readProjectMemory('deletion-a')).deleted&&readProjectState(localStorage,'deletion-fixture').state.pendingMemoryPurges.length===0,'purge and acknowledgement');
  check((await readProjectMemory('deletion-b')).notes.length===1,'unrelated memory preserved');
 }else throw Error('Unknown phase');
 await fetch('/result?phase='+phase,{method:'POST',body:JSON.stringify({n})});
}catch(error){await fetch('/result?phase='+phase,{method:'POST',body:JSON.stringify({error:String(error),n})})}
</script>`;
let pending;
const server=createServer((req,res)=>{
 if(req.url==='/memory.mjs'){res.setHeader('content-type','text/javascript');res.end(module)}
 else if(req.url==='/project-tasks.mjs'){res.setHeader('content-type','text/javascript');res.end(tasks)}
 else if(req.url==='/project-canvas.mjs'){res.setHeader('content-type','text/javascript');res.end(canvas)}
 else if(req.url==='/source-intake.mjs'){res.setHeader('content-type','text/javascript');res.end(intake)}
 else if(req.url==='/adaptive-project.mjs'){res.setHeader('content-type','text/javascript');res.end(adaptive)}
 else if(req.url==='/storage.mjs'){res.setHeader('content-type','text/javascript');res.end(storageModule)}
 else if(req.url==='/result?phase='+pending?.phase&&req.method==='POST'){
  let body='';req.on('data',chunk=>{body+=chunk;if(body.length>4096)req.destroy()});req.on('end',()=>{res.end('ok');try{pending.resolve(JSON.parse(body))}catch{pending.resolve({error:'Invalid result'})}})
 }else{res.setHeader('content-type','text/html');res.end(page)}
});
async function launch(phase,expected){
 let finish,timer;
 const outcome=new Promise(resolve=>{finish=resolve});pending={phase,resolve:finish};
 const child=spawn(process.env.JARVIS_CHROME||'google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--disable-sync','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/?phase='+phase],{stdio:'ignore'});
 const exited=new Promise(resolve=>{child.once('exit',resolve);child.once('error',error=>{finish({error:String(error)});resolve(null)})});
 child.once('exit',code=>finish({error:'Browser exited '+code}));
 try{
  const result=await Promise.race([outcome,new Promise(resolve=>{timer=setTimeout(()=>resolve({error:'Browser timeout'}),30000)})]);
  assert.equal(result.error,undefined,result.error);assert.equal(result.n,expected);
 }finally{
  clearTimeout(timer);
  if(child.exitCode===null&&child.signalCode===null)child.kill('SIGTERM');
  let exitTimer;try{await Promise.race([exited,new Promise((_,reject)=>{exitTimer=setTimeout(()=>reject(Error('Browser did not exit')),10000)})])}finally{clearTimeout(exitTimer)}
 }
}
try{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 await launch('write',10);await launch('recover',18);
 console.log('Checkpoint, canvas, repository graph and deletion process-restart acceptance: 28/28 passed');
}finally{server.close();await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200})}
