import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const profile=await mkdtemp(join(tmpdir(),'jarvis-memory-test-'));
const module=await readFile(new URL('../web-app/src/lib/jarvis/project-memory.mjs',import.meta.url));
const recipes=await readFile(new URL('../web-app/src/lib/jarvis/project-recipes.mjs',import.meta.url));
const brief=await readFile(new URL('../web-app/src/lib/jarvis/project-research-brief.mjs',import.meta.url));
const tasks=await readFile(new URL('../web-app/src/lib/jarvis/project-tasks.mjs',import.meta.url));
const searchModule=await readFile(new URL('../web-app/src/lib/jarvis/project-search.mjs',import.meta.url));
const canvas=await readFile(new URL('../web-app/src/lib/jarvis/project-canvas.mjs',import.meta.url));
const compareModule=await readFile(new URL('../web-app/src/lib/jarvis/local-preference-comparison.mjs',import.meta.url));
const intake=await readFile(new URL('../web-app/src/lib/jarvis/source-intake.mjs',import.meta.url));
const adaptive=await readFile(new URL('../web-app/src/lib/jarvis/adaptive-project.mjs',import.meta.url));
const page=`<!doctype html><meta charset="utf-8"><script type="module">
import {readProjectMemory,writeProjectMemory,purgeProjectMemory,compileContext} from '/memory.mjs';
import {searchProject} from '/project-search.mjs';
import {createProjectRecipe} from '/project-recipes.mjs';
import {createResearchBrief} from '/project-research-brief.mjs';
import {makePreferenceComparison,runPreferenceComparison} from '/local-preference-comparison.mjs';
let n=0;const check=(condition,label)=>{if(!condition)throw Error(label);n++};
try{
 const a=await readProjectMemory('synthetic-a');check(a.revision===0&&a.notes.length===0,'empty');
 const first=await writeProjectMemory('synthetic-a',0,{type:'add',kind:'decision',title:'Fixture',body:'Synthetic only'});
 const again=await readProjectMemory('synthetic-a');check(again.notes[0].id===first.notes[0].id&&again.revision===1,'reopen persistence');
 const other=await readProjectMemory('synthetic-b');check(other.notes.length===0,'isolation');
 const contenders=await Promise.allSettled(['One','Two'].map(title=>writeProjectMemory('synthetic-a',1,{type:'add',kind:'fact',title,body:'Fixture'})));
 check(contenders.filter(x=>x.status==='fulfilled').length===1&&contenders.filter(x=>x.status==='rejected').length===1,'transaction conflict');
 const current=await readProjectMemory('synthetic-a');check(current.notes.length===2&&current.revision===2,'no lost update');
 const linked=await writeProjectMemory('synthetic-a',2,{type:'link',from:current.notes[0].id,to:current.notes[1].id,relation:'supports'});
 check(JSON.parse(compileContext(linked,current.notes.map(x=>x.id)).text).links.length===1,'persisted graph');
 const configured=await writeProjectMemory('synthetic-a',linked.revision,{type:'adaptive-settings',policy:{learning:'auto',searchRecovery:'off',refreshAfterConflict:true}});
 const taught=await writeProjectMemory('synthetic-a',configured.revision,{type:'adaptive-feedback',text:'Write concise answers'});
 const recovered=await readProjectMemory('synthetic-a');check(recovered.revision===taught.revision&&recovered.adaptation.policy.refreshAfterConflict===true,'saved independent recovery settings');
 check(JSON.parse(compileContext(recovered,[]).text).preferences[0].text==='Write concise answers','taught preference persisted in context');
 check((await readProjectMemory('synthetic-b')).adaptation===undefined,'project preferences isolated');
 const project=(await readProjectMemory('synthetic-a'));
 const sourced=await writeProjectMemory('synthetic-a',project.revision,{type:'save-source-idea',title:'Fixture source',body:'Evaluate bounded recovery',review:{url:'https://github.com/example/project',expected:'Unit test rejects stale state',decision:'investigate',license:'',bytes:null}});
 const roundTrip=await readProjectMemory('synthetic-a');
 const sourceNote=roundTrip.notes.find(n=>n.title==='Fixture source');
 check(roundTrip.revision===sourced.revision&&sourceNote.review.url==='https://github.com/example/project','source review persisted');
 check(JSON.parse(compileContext(roundTrip,[sourceNote.id]).text).notes[0].review.expected==='Unit test rejects stale state','context retains provenance and criterion');
 const plan=makePreferenceComparison(roundTrip,[sourceNote.id]);
 const runs=[];
 const pair=await runPreferenceComparison(plan,{verify:async()=>{},invokeLocal:async text=>{runs.push(JSON.parse(text));return runs.length}});
 check(pair.baseline===1&&pair.treatment===2&&!runs[0].preferences&&runs[1].preferences.length===1,'paired comparison changes only preference context');
 check(JSON.stringify(runs[0].notes)===JSON.stringify(runs[1].notes)&&(await readProjectMemory('synthetic-a')).revision===roundTrip.revision,'comparison preserves selected notes and stored revision');
 const importedRow=title=>JSON.stringify({url:'https://x.com/example/status/27?track=fixture',title,idea:'Synthetic idea',expected:'Visible in project'});
 const invalid=await Promise.allSettled([writeProjectMemory('synthetic-a',roundTrip.revision,{type:'import-source-ideas',raw:importedRow('Source 1')+'\\n!'})]);
 check(invalid[0].status==='rejected'&&(await readProjectMemory('synthetic-a')).revision===roundTrip.revision,'invalid batch aborts the real IndexedDB transaction');
 const imported=await writeProjectMemory('synthetic-a',roundTrip.revision,{type:'import-source-ideas',raw:importedRow('Source 1')+'\\n'+importedRow('Source 2')});
 const importedNotes=(await readProjectMemory('synthetic-a')).notes.slice(-2);
 check(imported.revision===roundTrip.revision+1&&importedNotes.every(n=>n.review?.url==='https://x.com/example/status/27'&&n.review.decision==='investigate'),'batch persisted in one revision');
 check((await readProjectMemory('synthetic-b')).notes.length===0,'import stays inside the selected project');
 const stale=await Promise.allSettled([writeProjectMemory('synthetic-a',roundTrip.revision,{type:'import-source-ideas',raw:importedRow('Stale')})]);
 check(stale[0].status==='rejected'&&(await readProjectMemory('synthetic-a')).revision===imported.revision,'stale batch is not replayed');
 const linkedTask=await writeProjectMemory('synthetic-a',imported.revision,{type:'task-from-source',id:importedNotes[0].id});
 const task=(await readProjectMemory('synthetic-a')).tasks[0];
 check(task.origin.noteId===importedNotes[0].id&&task.criterion==='Visible in project'&&task.status==='ready','import converts into a real IndexedDB task');
 const duplicate=await Promise.allSettled([writeProjectMemory('synthetic-a',linkedTask.revision,{type:'task-from-source',id:importedNotes[0].id})]);
 check(duplicate[0].status==='rejected'&&(await readProjectMemory('synthetic-a')).revision===linkedTask.revision&&(await readProjectMemory('synthetic-b')).tasks===undefined,'no duplicate or cross-project write');
 const found=searchProject(await readProjectMemory('synthetic-a'),'visible in project');
 check(found.hits.some(h=>h.kind==='source')&&found.hits.some(h=>h.kind==='task'),'bounded project search covers stored sources and tasks');
 check(searchProject(await readProjectMemory('synthetic-b'),'visible in project').matched===0,'project search cannot cross the snapshot');
 const beforeBrief=await readProjectMemory('synthetic-a');
 const action=createResearchBrief(beforeBrief,[importedNotes[0].id]);
 check((await readProjectMemory('synthetic-a')).canvas===undefined,'research preview is read only');
 await writeProjectMemory('synthetic-a',beforeBrief.revision,action);
 const savedBrief=await readProjectMemory('synthetic-a');
 check(savedBrief.canvas[0].versions[0].body===action.body&&savedBrief.canvas[0].format==='text','brief accepted as plain Canvas and persisted');
 let otherBriefBlocked=false;
 try{ createResearchBrief(await readProjectMemory('synthetic-b'),[importedNotes[0].id]); }catch{ otherBriefBlocked=true; }
 check(otherBriefBlocked&&(await readProjectMemory('synthetic-b')).canvas===undefined,'brief cannot use or create records in another project');
 const staleBrief=await Promise.allSettled([writeProjectMemory('synthetic-a',beforeBrief.revision,action)]);
 check(staleBrief[0].status==='rejected'&&(await readProjectMemory('synthetic-a')).canvas.length===1,'stale brief cannot write again');
 const recipe=createProjectRecipe('project-handoff');
 check((await readProjectMemory('synthetic-a')).canvas.length===1,'recipe preview is read only');
 await writeProjectMemory('synthetic-a',savedBrief.revision,recipe);
 const savedRecipe=await readProjectMemory('synthetic-a');
 check(savedRecipe.canvas[1].versions[0].body===recipe.body&&savedRecipe.canvas[1].format==='markdown','recipe is stored as editable Canvas');
 const staleRecipe=await Promise.allSettled([writeProjectMemory('synthetic-a',savedBrief.revision,recipe)]);
 check(staleRecipe[0].status==='rejected'&&(await readProjectMemory('synthetic-a')).canvas.length===2,'stale recipe cannot duplicate Canvas');
 check((await readProjectMemory('synthetic-b')).canvas===undefined,'recipe stays inside the selected project');
 await purgeProjectMemory('synthetic-a');const deleted=await readProjectMemory('synthetic-a');check(deleted.deleted&&deleted.notes.length===0&&deleted.links.length===0&&deleted.adaptation===undefined,'purge');
 let rejected=false;try{await writeProjectMemory('synthetic-a',deleted.revision,{type:'add',kind:'fact',title:'Stale',body:'Fixture'})}catch{rejected=true}
 check(rejected,'no stale resurrection');
 check((await readProjectMemory('synthetic-b')).deleted===false,'purge isolation');
 await fetch('/result',{method:'POST',body:JSON.stringify({n})});
}catch(error){await fetch('/result',{method:'POST',body:JSON.stringify({error:String(error),n})})}
</script>`;
let done;const outcome=new Promise(resolve=>{done=resolve});
const server=createServer((req,res)=>{
 if(req.url==='/memory.mjs'||req.url==='/project-memory.mjs'){res.setHeader('content-type','text/javascript');res.end(module)}
 else if(req.url==='/project-search.mjs'){res.setHeader('content-type','text/javascript');res.end(searchModule)}
 else if(req.url==='/project-recipes.mjs'){res.setHeader('content-type','text/javascript');res.end(recipes)}
 else if(req.url==='/project-research-brief.mjs'){res.setHeader('content-type','text/javascript');res.end(brief)}
 else if(req.url==='/project-tasks.mjs'){res.setHeader('content-type','text/javascript');res.end(tasks)}
 else if(req.url==='/project-canvas.mjs'){res.setHeader('content-type','text/javascript');res.end(canvas)}
 else if(req.url==='/source-intake.mjs'){res.setHeader('content-type','text/javascript');res.end(intake)}
 else if(req.url==='/local-preference-comparison.mjs'){res.setHeader('content-type','text/javascript');res.end(compareModule)}
 else if(req.url==='/adaptive-project.mjs'){res.setHeader('content-type','text/javascript');res.end(adaptive)}
 else if(req.url==='/result'&&req.method==='POST'){let body='';req.on('data',chunk=>{body+=chunk;if(body.length>4096)req.destroy()});req.on('end',()=>{res.end('ok');try{done(JSON.parse(body))}catch{done({error:'Invalid result'})}})}
 else{res.setHeader('content-type','text/html');res.end(page)}
});
let chrome,timer;
try{
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
 chrome=spawn(process.env.JARVIS_CHROME||'google-chrome',['--headless','--no-sandbox','--disable-gpu','--disable-background-networking','--no-first-run','--disable-sync','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port],{stdio:'ignore'});
 chrome.once('error',error=>done({error:String(error)}));chrome.once('exit',code=>done({error:'Chrome exited '+code}));
 const result=await Promise.race([outcome,new Promise(resolve=>{timer=setTimeout(()=>resolve({error:'Browser test timed out'}),30000)})]);
 assert.equal(result.error,undefined,result.error);assert.equal(result.n,32);console.log('IndexedDB browser acceptance: '+result.n+'/32 passed');
}finally{clearTimeout(timer);if(chrome&&chrome.exitCode===null){chrome.kill();await Promise.race([new Promise(resolve=>chrome.once('exit',resolve)),new Promise(resolve=>setTimeout(resolve,2000))])}server.close();await rm(profile,{recursive:true,force:true,maxRetries:5,retryDelay:200})}
