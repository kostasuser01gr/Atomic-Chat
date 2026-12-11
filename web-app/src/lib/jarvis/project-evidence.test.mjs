import test from 'node:test';
import assert from 'node:assert/strict';
import {searchProjectEvidence} from './project-evidence.mjs';
function fixtures(){const thread=(id,p="p",updated=1)=>({id,title:id,updated,metadata:{project:{id:p}}});const msg=(id,thread_id,value,extra={})=>({id,thread_id,role:"user",status:"ready",created_at:1,content:[{type:"text",text:{value}}],...extra});return {thread,msg}}
async function cases(check){
  const {thread,msg}=fixtures();
  const run=(ts,q,by,signal)=>searchProjectEvidence("p",ts,q,async id=>{if(by[id] instanceof Error)throw by[id];return by[id]??[]},signal);
  let called=[];let r=await searchProjectEvidence("p",[thread("a"),thread("b","other"),thread("temporary-chat"),thread("a")],"μνημη",async id=>{called.push(id);return [msg("1",id,"Μνήμη έργου")]});
  check("project isolation, dedup and Greek normalization",called.join(",")==="a"&&r.results.length===1&&r.results[0].messageId==="1");
  r=await run([thread("a")],"secret",{a:[msg("1","other","secret"),msg("2","a","secret",{status:"pending"}),msg("3","a","secret",{role:"tool"}),msg("4","a","",{content:[{type:"reasoning",text:{value:"secret"}},{type:"tool_call",output:"secret"}]}),msg("5","a","secret",{role:"assistant"})]});
  check("exclude wrong thread, pending, tool and reasoning",r.results.map(x=>x.messageId).join(",")==="5");
  r=await run([thread("a")],"alpha beta",{a:[msg("1","a","alpha"),msg("2","a","alpha beta"),msg("2","a","alpha beta")]});
  check("rank evidence and dedup message identity",r.results.map(x=>x.messageId).join(",")==="2,1");
  r=await run(Array.from({length:15},(_,i)=>thread("t"+i,"p",i)),"alpha",Object.fromEntries(Array.from({length:15},(_,i)=>["t"+i,Array.from({length:105},(_,j)=>msg("m"+j,"t"+i,"alpha"))])));
  check("all threads, messages and results",r.eligibleThreads===15&&r.scannedThreads===15&&r.examinedMessages===1575&&r.totalMatches===1575&&r.results.length===1575);
  r=await run([thread("a"),thread("b"),thread("c")],"alpha",{a:new Error("failure"),b:[],c:[msg("1","c","alpha")]});
  check("partial read evidence disclosed",r.failedThreads===1&&r.emptyThreads===1&&r.scannedThreads===2&&r.results.length===1);
  r=await run([thread("a")],"needle",{a:[msg("1","a","x".repeat(900)+" needle "+ "y".repeat(900))]});
  check("excerpt contains match and is bounded",r.results[0].excerpt.includes("needle")&&r.results[0].excerpt.length<=362);
  r=await run([thread("a")],"needle",{a:[msg("1","a","x".repeat(16000)+" needle")]});
  check("full message searchable",r.results.length===1&&r.results[0].excerpt.includes("needle"));
  r=await run([thread("a")],"x".repeat(220),{a:[msg("1","a","x".repeat(220))]});check("long query accepted",r.results.length===1);
  let rejected=false;
  r=await run([thread("a")],"needle",{a:[msg("1","a","ﬃ".repeat(500)+" needle ")]});
  check("Unicode normalization preserves matching excerpt",r.results[0].excerpt.includes("needle"));
  r=await run([thread("a")],"needle",{a:[msg("1","a","",{content:[...Array.from({length:51},()=>({type:"text",text:{value:"irrelevant"}})),{type:"text",text:{value:"needle"}}]})]});
  check("all text parts searched",r.results.length===1);
  rejected=false;try{await run([thread("a")],"!!",{})}catch{rejected=true}check("empty query rejected",rejected);
  rejected=false;try{await run([thread("a")],"alpha",{},{aborted:true})}catch{rejected=true}check("cancel before fetch",rejected);
}
test('project evidence acceptance',async()=>{let count=0;await cases((name,ok)=>{assert.ok(ok,name);count++});assert.equal(count,12)});

test('cross-project search respects explicit scopes and reports its per-search cap',async()=>{
 const {searchOrdinaryProjectEvidence}=await import('./project-evidence.mjs')
 const {thread,msg}=fixtures()
 const read=[]
 const many=Array.from({length:121},(_,i)=>thread('t'+i,i%2?'ordinary-a':'ordinary-b',i))
 const r=await searchOrdinaryProjectEvidence(['ordinary-a','ordinary-b'],
  [...many,thread('secret','secure',999),thread('temporary-chat','ordinary-a',999),{id:'loose'}],
  'Μνήμη',async(id,project)=>{read.push([id,project]);return [msg('m',id,'μνημη')]})
 assert.equal(r.omittedThreads,1)
 assert.equal(r.scannedThreads,120)
 assert.equal(r.totalMatches,120)
 assert.deepEqual(read[0],['t120','ordinary-b'])
 assert.ok(read.every(([id,project])=>id!=='t0'&&/^ordinary-/.test(project)))
 assert.ok(r.results.every(row=>/^ordinary-/.test(row.projectId)))
})
