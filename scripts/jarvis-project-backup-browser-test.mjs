import {createServer} from 'node:http';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';

const page=`<!doctype html><meta charset="utf-8"><body><script type="module">
import {readProjectMemory,writeProjectMemory,purgeProjectMemory,exportProjectBackup,inspectProjectBackup,restoreProjectBackup} from '/project-memory.mjs';
let n=0; const check=(ok,label)=>{if(!ok)throw Error(label);n++};
const denied=async(fn,pattern)=>{try{await fn();return false}catch(e){return pattern.test(e.message)}};
const authorize=async()=>{};
const phase=new URL(location.href).searchParams.get('phase');
try {
  if (phase==='export'){
    const id='source-profile';
    let state=await writeProjectMemory(id,0,{type:'save-source-idea',title:'Synthetic source',body:'No real data',review:{url:'https://github.com/example/project',expected:'Check restore',decision:'investigate',license:'',bytes:null}});
    const source=state.notes[0].id;
    const add=async action=>{state=await writeProjectMemory(id,state.revision,action)};
    await add({type:'task-from-source',id:source});
    await add({type:'canvas-create',title:'Draft',format:'markdown',body:'Version one'});
    await add({type:'canvas-save',id:state.canvas[0].id,base:1,body:'Version two'});
    await add({type:'save-checkpoint',checkpoint:{goal:'Protect local state',completed:'Initial test',blockers:'',next:'New-profile restore',repository:'',commit:'',evidence:'Fixture',status:'active'}});
    await add({type:'adaptive-settings',policy:{learning:'auto',searchRecovery:'off',refreshAfterConflict:true}});
    await add({type:'adaptive-feedback',text:'Write concise answers'});
    const raw=await exportProjectBackup(state);
    check(JSON.stringify(await inspectProjectBackup(raw))===JSON.stringify(state),'validated exact snapshot');
    check((await fetch('/fixture',{method:'POST',body:raw})).ok,'fixture exported');
  } else {
    const raw=await (await fetch('/fixture')).text();
    const source=await inspectProjectBackup(raw);
    check((await readProjectMemory(source.projectId)).revision===0,'truly fresh profile');
    const unrelated=await writeProjectMemory('other',0,{type:'add',kind:'fact',title:'Unrelated',body:'Protected'});
    const envelope=JSON.parse(raw);
    envelope.payload=envelope.payload.replace('Version one','Tampered');
    check(await denied(()=>restoreProjectBackup('restore',JSON.stringify(envelope),authorize),/integrity/),'tamper rejected');
    check(await denied(()=>restoreProjectBackup('restore',raw,async()=>{throw Error('Policy denied')}),/Policy denied/),'policy denied');
    check((await readProjectMemory('restore')).revision===0,'rejection made no write');
    const attempts=await Promise.allSettled([restoreProjectBackup('restore',raw,authorize),restoreProjectBackup('restore',raw,authorize)]);
    check(attempts.filter(x=>x.status==='fulfilled').length===1,'restore race commits only once');
    const restored=await readProjectMemory('restore');
    check(JSON.stringify(restored)===JSON.stringify({...source,projectId:'restore',revision:1}),'complete exact restore with new identity');
    check(restored.tasks[0].origin.noteId===restored.notes[0].id,'task source preserved');
    check(restored.canvas[0].versions.length===2,'all Canvas versions preserved');
    check(restored.checkpoint.goal==='Protect local state','checkpoint preserved');
    check(restored.adaptation.policy.learning==='auto','preferences preserved');
    check(await denied(()=>restoreProjectBackup('other',raw,authorize),/requires empty/),'nonempty target rejected');
    check(JSON.stringify(await readProjectMemory('other'))===JSON.stringify(unrelated),'unrelated project unchanged');
    await purgeProjectMemory('deleted');
    check(await denied(()=>restoreProjectBackup('deleted',raw,authorize),/requires empty/),'no deleted project resurrection');
  }
  await fetch('/result',{method:'POST',body:'PASS '+n});
} catch(e) { await fetch('/result',{method:'POST',body:'FAIL '+e.message}); }
</script>`;
let fixture='', reported='';
const server=createServer(async (req,res)=>{
  try{
    if(req.url==='/result'&&req.method==='POST'){
      for await(const chunk of req)reported+=chunk;
      return res.end('received');
    }
    if(req.url==='/fixture'){
      if(req.method==='POST'){for await(const chunk of req)fixture+=chunk;return res.end('stored');}
      return res.end(fixture);
    }
    const pathname=new URL(req.url,'http://127.0.0.1').pathname;
    if(/^\/[a-z-]+\.mjs$/.test(pathname)){
      res.setHeader('Content-Type','text/javascript');
      return res.end(await readFile(new URL('../web-app/src/lib/jarvis'+pathname,import.meta.url)));
    }
    res.setHeader('Content-Type','text/html');
    res.end(page);
  }catch{res.writeHead(404).end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
try{
  for(const [phase,count] of [['export',2],['restore',13]]){
    const profile=await mkdtemp(join(tmpdir(),'jarvis-backup-profile-'));
    try{
      reported='';
      const browser=spawn(process.env.JARVIS_CHROME??'chromium',['--headless','--disable-gpu','--no-sandbox','--disable-dev-shm-usage','--no-first-run','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+profile,'http://127.0.0.1:'+server.address().port+'/?phase='+phase]);
      let stderr='', failure;
      browser.stderr.on('data',x=>stderr+=x);
      browser.on('error',error=>{failure=error});
      const closed=new Promise(resolve=>browser.on('close',resolve));
      try {
        const deadline=Date.now()+15000;
        while(!reported&&!failure&&browser.exitCode===null&&Date.now()<deadline)await new Promise(resolve=>setTimeout(resolve,80));
        assert.equal(reported,'PASS '+count,failure?.message??(reported||stderr.slice(-1400)));
      } finally {
        if(browser.exitCode===null&&!failure)browser.kill();
        await closed;
      }
      console.log(phase+': '+count+' Chromium checks passed in separate profiles');
    }finally{await rm(profile,{recursive:true,force:true,maxRetries:3});}
  }
}finally{await new Promise(resolve=>server.close(resolve));}
