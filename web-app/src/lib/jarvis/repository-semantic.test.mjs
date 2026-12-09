import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {semanticSourceSearch} from './repository-source.mjs';
import {acquireEmbeddingLease} from './knowledge-retrieval.mjs';
const hash=text=>createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex');
const text=Array.from({length:25},(_,i)=>'line '+i).concat(['x'.repeat(999)+'🙂'+'tail','', 'needle']).join('\n');
const oid=hash(text),path='src/test.ts';
const manifest={schema:'jarvis.git-tree.v1',repository:'example/demo',commit:'a'.repeat(40),tree:'b'.repeat(40),totalEntries:1,truncated:false,entries:[{path,oid,mode:'100644',type:'blob'}],sources:[{path,oid,text}]};
const ready={modelId:'fixture',pid:42,since:10,dims:2,queryPrefix:'q: ',documentPrefix:'d: ',declaredBytes:1000};
const reply=request=>({status:200,body:{data:request.input.map((value,index)=>({index,embedding:index===0||value.includes('needle')?[1,0]:[0,1]}))}});
test('semantic source search scores every nonempty line across sequential batches',async()=>{
 const requests=[],progress=[];
 const result=await semanticSourceSearch(manifest,'find it',ready,async request=>{requests.push(request);return reply(request)},{onProgress:p=>progress.push(p)});
 assert.equal(result.lines,27);assert.equal(result.segments,28);assert.equal(result.batches,3);
 assert.equal(result.results.length,27);assert.equal(result.results[0].line,28);assert.equal(result.results[0].text,'needle');
 assert.equal(result.results.find(row=>row.line===26).text,text.split('\n')[25]);
 assert.ok(requests.every(r=>r.model==='fixture'&&r.input.length<=13&&r.input[0]==='q: find it'));
 const segments=requests.flatMap(r=>r.input.slice(1).map(s=>s.slice(3)));
 assert.equal(segments[25]+segments[26],text.split('\n')[25]);
 assert.ok(segments.every(s=>s.length<=1000));
 assert.deepEqual(progress.at(-1),{batches:3,segments:28,lines:27});
});
test('failed or cancelled batch never returns misleading partial results',async()=>{
 let calls=0;
 await assert.rejects(semanticSourceSearch(manifest,'query',ready,async request=>{calls++;return calls===2?{status:500}:reply(request)}),/Invalid local embedding/);
 assert.equal(calls,2);
 const controller=new AbortController();calls=0;
 await assert.rejects(semanticSourceSearch(manifest,'query',ready,async request=>{calls++;controller.abort();return reply(request)},{signal:controller.signal}),/cancelled/);
 assert.equal(calls,1);
});
test('one shared frontend lease releases safely',()=>{
 const release=acquireEmbeddingLease();assert.equal(typeof release,'function');assert.equal(acquireEmbeddingLease(),null);
 release();const second=acquireEmbeddingLease();assert.equal(typeof second,'function');release();assert.equal(acquireEmbeddingLease(),null);second();
});
