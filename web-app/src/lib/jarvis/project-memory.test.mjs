import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,checkSnapshot,change,tombstone,compileContext} from './project-memory.mjs';
function runCases(check){
  const add=(s,id,kind="decision",body="Synthetic evidence")=>change(s,s.revision,{type:"add",kind,title:id,body},100,id);
  const mustReject=(fn)=>{try{fn();return false}catch{return true}};
  let a=empty("p-a"),b=empty("p-b");a=add(a,"a");a=add(a,"b","goal");
  check("project scope and stable identity",a.notes.length===2&&b.notes.length===0&&a.notes[0].source==="manual");
  check("invalid cross-project snapshot",mustReject(()=>checkSnapshot(a,"p-b")));
  check("revision conflict",mustReject(()=>change(a,0,{type:"remove",id:"a"},100,"unused")));
  const edited=change(a,a.revision,{type:"edit",id:"a",kind:"fact",title:"Revised",body:"new"},50,"unused");
  check("edit retains identity, provenance and monotonic time",edited.notes[0].id==="a"&&edited.notes[0].createdAt===100&&edited.notes[0].updatedAt===100&&edited.notes[0].kind==="fact"&&a.notes[0].title==="a");
  const linked=change(edited,edited.revision,{type:"link",from:"a",to:"b",relation:"supports"},101,"unused");
  check("typed edge",linked.links.length===1&&linked.links[0].relation==="supports");
  check("duplicate edge rejected",mustReject(()=>change(linked,linked.revision,{type:"link",from:"a",to:"b",relation:"supports"},101,"unused")));
  check("dangling edge rejected",mustReject(()=>change(linked,linked.revision,{type:"link",from:"a",to:"foreign",relation:"supports"},101,"unused")));
  check("self edge rejected",mustReject(()=>change(linked,linked.revision,{type:"link",from:"a",to:"a",relation:"supports"},101,"unused")));
  const preview=compileContext(linked,["a","b"]);
  check("explicit context preview retains edge",JSON.parse(preview.text).links.length===1&&preview.includedNotes===2);
  check("unselected notes and edges excluded",JSON.parse(compileContext(linked,["a"]).text).links.length===0&&JSON.parse(compileContext(linked,["a"]).text).notes.length===1);
  check("unknown selection rejected",mustReject(()=>compileContext(linked,["foreign"])));
  const large=add(linked,"large","fact","x".repeat(1200));const limited=compileContext(large,["large"],256);
  check("whole-note context budget",limited.text.length<=256&&limited.omittedNotes===1&&limited.includedNotes===0);
  const removed=change(linked,linked.revision,{type:"remove",id:"a"},102,"unused");
  check("remove cleans incident edges",removed.notes.length===1&&removed.links.length===0);
  const unlinked=change(linked,linked.revision,{type:"unlink",from:"a",to:"b",relation:"supports"},102,"unused");
  check("unlink preserves notes",unlinked.notes.length===2&&unlinked.links.length===0);
  check("long content retained",add(a,"long","fact","x".repeat(12001)).notes.at(-1).body.length===12001);
  check("invalid category rejected",mustReject(()=>add(a,"unknown","system")));
  check("corruption rejected",mustReject(()=>checkSnapshot({...a,notes:[a.notes[0],a.notes[0]]},"p-a")));
  const deleted=tombstone(linked);
  check("purge removes content and prevents stale recreation",deleted.deleted&&deleted.notes.length===0&&deleted.links.length===0&&mustReject(()=>add(deleted,"x"))&&tombstone(deleted)===deleted);
  let full=empty("full");for(let i=0;i<105;i++)full=add(full,"n"+i);
  check("no arbitrary note count cap",full.notes.length===105);
  for(let i=1;i<105;i++){
    full=change(full,full.revision,{type:"link",from:"n0",to:"n"+i,relation:"supports"},101,"unused");
    full=change(full,full.revision,{type:"link",from:"n"+i,to:"n0",relation:"depends_on"},101,"unused");
  }
  check("no arbitrary relationship count cap",full.links.length===208);
  const title="t".repeat(121);full=change(full,full.revision,{type:"add",kind:"fact",title,body:"Full note"},102,"long-title");
  check("no arbitrary title length cap",full.notes.at(-1).title===title);
  check("context selection covers all notes before applying disclosed preview budget",compileContext(full,full.notes.map(n=>n.id)).includedNotes+compileContext(full,full.notes.map(n=>n.id)).omittedNotes===106);
}
test('curated memory, graph and context contracts',()=>{let n=0;runCases((label,ok)=>{assert.ok(ok,label);n++});assert.equal(n,22)});
