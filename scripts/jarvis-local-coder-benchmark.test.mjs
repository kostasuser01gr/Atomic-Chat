import assert from 'node:assert/strict'
import test from 'node:test'
import {benchmarkLocalCoder} from './jarvis-local-coder-benchmark.mjs'
const name='fixture:local', digest='a'.repeat(64)
function fake({size=1100000000,wrong=false,changed=false,missing=false}={}){
  const calls=[]
  let n=0,tags=0
  const fetcher=async(url,options)=>{
    const u=new URL(url)
    assert.equal(u.origin,'http://127.0.0.1:11434')
    assert.equal(options.redirect,'error')
    calls.push(u.pathname)
    if(u.pathname==='/api/tags')return Response.json({models:missing?[]:[{name,digest:++tags>1&&changed?'b'.repeat(64):digest,size}]})
    if(u.pathname==='/api/ps')return Response.json({models:[{name,digest,size:1200000000,size_vram:900000000}]})
    assert.equal(u.pathname,'/api/generate')
    const args=JSON.parse(options.body);assert.equal(args.model,name);assert.equal(args.stream,false);assert.equal(args.options.num_ctx,2048)
    const answer=[[null,null,0],[6,4],{b:2,a:3}][n++%3]
    return Response.json({done:true,model:name,response:wrong?'no JSON':JSON.stringify({answer}),eval_count:10,load_duration:1000000})
  }
  return {fetcher,calls}
}
test('measures six bounded fixed cases without running generated code',async()=>{
  const {fetcher,calls}=fake(),r=await benchmarkLocalCoder(name,fetcher)
  assert.equal(r.correct,6);assert.equal(r.total,6);assert.equal(r.reportedGpuBytes,900000000)
  assert.equal(r.limits.peakSystemRamBytes,null);assert.equal(r.limits.executesGeneratedCode,false)
  assert.deepEqual(calls,['/api/tags',...Array(6).fill('/api/generate'),'/api/ps','/api/tags'])
})
test('scores unparseable answers as failures',async()=>{
  assert.equal((await benchmarkLocalCoder(name,fake({wrong:true}).fetcher)).correct,0)
})
test('does not generate for missing, over-budget or unpinned-name input',async()=>{
  const missing=fake({missing:true}),over=fake({size:8000000001})
  await assert.rejects(benchmarkLocalCoder(name,missing.fetcher),/not installed/)
  await assert.rejects(benchmarkLocalCoder(name,over.fetcher),/at or below 8 GB/)
  await assert.rejects(benchmarkLocalCoder('fixture',over.fetcher),/explicit tag/)
  assert.deepEqual(missing.calls,['/api/tags']);assert.deepEqual(over.calls,['/api/tags'])
})
test('refuses to certify an unstable model identity',async()=>{
  await assert.rejects(benchmarkLocalCoder(name,fake({changed:true}).fetcher),/changed during/)
})
