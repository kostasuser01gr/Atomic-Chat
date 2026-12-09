import test from 'node:test';
import assert from 'node:assert/strict';
import {rankNotes,graphExpand,semanticMemorySearch,vectorsFromReply,readyEmbedding,sameEmbedding} from './knowledge-retrieval.mjs';
function cases(check){
  const note=(id,title,body,updatedAt=1)=>({id,title,body,updatedAt});
  const state={deleted:false,notes:[note("a","Μνήμη","Τοπική αποθήκευση"),note("b","Rollback","restore snapshot",2),note("c","unrelated","other",3)],links:[{from:"a",to:"b",relation:"depends_on"},{from:"b",to:"c",relation:"supports"}]};
  const bad=fn=>{try{fn();return false}catch{return true}};
  let r=rankNotes(state,"μνημη");check("Greek accent-insensitive lexical rank",r[0].id==="a"&&r[0].lexical===0.75);
  check("no substring false positive",rankNotes(state,"μνη")[0].score===0);
  check("one-hop graph expansion and typed provenance",graphExpand(state,r).map(x=>x.id).join(",")==="a,b"&&graphExpand(state,r)[1].via[0].relation==="depends_on");
  check("no results without direct hits",graphExpand(state,rankNotes(state,"unknown")).length===0);
  check("empty query rejected but long query accepted",bad(()=>rankNotes(state,"!!!"))&&rankNotes(state,"a".repeat(201)).length===3);
  check("deleted memory rejected",bad(()=>rankNotes({...state,deleted:true},"memory")));
  const reply={status:200,body:{data:[{index:3,embedding:[0,1]},{index:1,embedding:[1,0]},{index:0,embedding:[1,0]},{index:2,embedding:[1,0]}]}};
  check("response indices honored",vectorsFromReply(reply,4,2)[3][1]===1);
  check("duplicate indices rejected",bad(()=>vectorsFromReply({status:200,body:{data:[{index:0,embedding:[1]},{index:0,embedding:[1]}]}},2,1)));
  check("zero nonfinite and shape errors rejected",bad(()=>vectorsFromReply({status:200,body:{data:[{index:0,embedding:[0]}]}},1,1))&&bad(()=>vectorsFromReply({status:200,body:{data:[{index:0,embedding:[Infinity]}]}},1,1))&&bad(()=>vectorsFromReply(reply,4,3)));
  check("HTTP error rejected",bad(()=>vectorsFromReply({...reply,status:500},4,2)));
  const many={...state,notes:Array.from({length:100},(_,i)=>note("n"+i,"note","x".repeat(1200),i)),links:[]};
  check("all lexical matches accessible",graphExpand(many,rankNotes(many,"note")).length===100);
  const status={state:"ready",enabled:true,model_id:"local",pid:42,since:10,dims:2,modalities:["text"]};
  const model={id:"local",engine:"llamacpp-upstream",dims:2,modalities:["text"],files:[{bytes:1000}],prompts:{query:"q: ",document:"d: "}};
  const ready=readyEmbedding(status,[model]);check("ready catalog model admitted",ready?.declaredBytes===1000);
  check("no idle, unknown or oversized model admission",!readyEmbedding({...status,state:"idle"},[model])&&!readyEmbedding(status,[])&&!readyEmbedding(status,[{...model,files:[{bytes:8_000_000_001}]}]));
  check("model identity and generation match",sameEmbedding(ready,ready)&&!sameEmbedding(ready,{...ready,pid:43})&&!sameEmbedding(ready,{...ready,since:11}));
}
test('bounded hybrid retrieval and graph contracts',()=>{let n=0;cases((label,ok)=>{assert.ok(ok,label);n++});assert.equal(n,14)});

test('all-note semantic ranking with complete segmentation and no candidate cap',async()=>{
 const notes=Array.from({length:25},(_,i)=>({id:'n'+i,title:'note '+i,body:'unrelated',updatedAt:i}));
 notes.push({id:'needle',title:'long',body:'x'.repeat(1400)+'🙂'+'needle',updatedAt:0});
 const state={deleted:false,notes,links:[]};
 const ready={modelId:'local',dims:2,queryPrefix:'q: ',documentPrefix:'d: '};
 const requests=[];
 const hybrid=await semanticMemorySearch(state,'find it',ready,async request=>{
   requests.push(request);
   return {status:200,body:{data:request.input.map((text,index)=>({index,embedding:index===0||text.includes('needle')?[1,0]:[0,1]}))}};
 });
 assert.equal(hybrid.embeddedNotes,26);assert.equal(hybrid.eligibleNotes,26);assert.equal(hybrid.segments,27);assert.equal(requests.length,3);
 assert.equal(hybrid.results[0].id,'needle');assert.ok(requests.every(r=>r.model==='local'&&r.input[0]==='q: find it'&&r.input.length<=13));
 const docs=requests.flatMap(r=>r.input.slice(1).map(text=>text.slice(3)));
 assert.equal(docs.slice(-2).join(''),notes.at(-1).title+'\n'+notes.at(-1).body);
 assert.ok(docs.every(text=>text.length<=1000));
 const controller=new AbortController();let calls=0;
 await assert.rejects(semanticMemorySearch(state,'find it',ready,async request=>{calls++;controller.abort();return {status:200,body:{data:request.input.map((_,index)=>({index,embedding:[1,0]}))}}},{signal:controller.signal}),/cancelled/);
 assert.equal(calls,1);
});
