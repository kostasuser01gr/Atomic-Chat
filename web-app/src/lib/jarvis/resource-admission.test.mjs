import test from 'node:test';
import assert from 'node:assert/strict';
import {admitEmbeddingUsage,estimateEmbeddingPayload} from './resource-admission.mjs';
test('OS-reported memory pressure and actual available bytes, without fixed CPU/RAM limits',()=>{
 const u={total_memory:16384,used_memory:15000,available_memory:1200,cpu:95,used_swap:200,total_swap:2048,memory_pressure:'normal'};
 assert.equal(admitEmbeddingUsage(u).allowed,true);
 assert.equal(admitEmbeddingUsage(u).freeMiB,1200);
 assert.equal(admitEmbeddingUsage(u).usedSwapMiB,200);
 for(const pressure of ['warning','critical'])assert.equal(admitEmbeddingUsage({...u,memory_pressure:pressure}).reason,'memory_pressure');
 assert.equal(admitEmbeddingUsage(u,1201*1024*1024).reason,'memory_headroom');
 assert.equal(admitEmbeddingUsage({...u,available_memory:0}).reason,'memory_headroom');
 assert.equal(admitEmbeddingUsage({...u,available_memory:undefined,memory_pressure:undefined}).pressure,'unknown');
 for(const invalid of [null,{...u,available_memory:-1},{...u,available_memory:Infinity},{...u,memory_pressure:'invalid'}])assert.equal(admitEmbeddingUsage(invalid).allowed,false);
 const request={input:['μ','text'],model:'fixture',encoding_format:'float'};
 assert.equal(estimateEmbeddingPayload(request,2),new TextEncoder().encode(JSON.stringify(request)).length+32);
 assert.throws(()=>estimateEmbeddingPayload(request,-1));
});
