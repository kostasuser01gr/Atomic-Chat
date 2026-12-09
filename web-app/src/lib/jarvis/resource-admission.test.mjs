import test from 'node:test';
import assert from 'node:assert/strict';
import {admitEmbeddingUsage} from './resource-admission.mjs';
function checks(check){
  const u=(total_memory,used_memory,cpu)=>({total_memory,used_memory,cpu});
  check("valid 16 GiB sample",admitEmbeddingUsage(u(16384,12000,35)).allowed);
  check("20% reserve on 16 GiB",admitEmbeddingUsage(u(16384,13000,35)).reserveMiB===3277);
  check("low headroom rejected",admitEmbeddingUsage(u(16384,14000,35)).reason==="memory_headroom");
  check("2 GiB floor on smaller host",admitEmbeddingUsage(u(8192,6144,20)).allowed&&!admitEmbeddingUsage(u(8192,6145,20)).allowed);
  check("high CPU rejected",admitEmbeddingUsage(u(16384,6000,80)).reason==="cpu_load");
  check("missing telemetry fails closed",!admitEmbeddingUsage(null).allowed&&!admitEmbeddingUsage({total_memory:16384}).allowed);
  check("invalid telemetry fails closed",[-1,NaN,Infinity,16385].every(v=>!admitEmbeddingUsage(u(16384,v,10)).allowed)&&!admitEmbeddingUsage(u(16384,1000,101)).allowed);
}
test('host telemetry admission',()=>{let n=0;checks((label,ok)=>{assert.ok(ok,label);n++});assert.equal(n,7)});
