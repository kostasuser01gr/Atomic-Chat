import test from 'node:test'
import assert from 'node:assert/strict'
import {classifySource,normalizeSourceReview,candidateAssessment} from './source-intake.mjs'
import {change,checkSnapshot,compileContext,empty,tombstone} from './project-memory.mjs'
const pin='a'.repeat(40)
const review=(url,extras={})=>normalizeSourceReview({url,decision:'investigate',expected:'No replay after cancellation',...extras})
test('pins exact GitHub revisions and Hugging Face model and Space references without claiming verification',()=>{
  const gh=classifySource('https://github.com/some/repo/blob/'+pin+'/source.ts?token=redacted#L1-L5')
  assert.equal(gh.revision,pin)
  assert.ok(!gh.url.includes('token'))
  assert.ok(gh.url.endsWith('#L1-L5'))
  assert.equal(classifySource('https://github.com/some/repo/tree/main').revision,null)
  assert.equal(classifySource('https://huggingface.co/spaces/demo/app').kind,'hf-space')
  assert.equal(classifySource('https://huggingface.co/Qwen/Qwen3-4B-GGUF').kind,'hf-model')
  for(const url of ['javascript:alert(1)','https://github.com.evil.test/u/r','https://user:pass@github.com/u/r','http://huggingface.co/a/b'])assert.throws(()=>classifySource(url))
})
test('an adoption record requires a pinned and licensed source plus an acceptance criterion',()=>{
  assert.throws(()=>review('https://github.com/u/r',{decision:'adopt',license:'MIT'}),/pinned/)
  assert.throws(()=>review('https://github.com/u/r/commit/'+pin,{decision:'adopt'}),/license/)
  assert.throws(()=>review('https://github.com/u/r',{expected:'  '}),/criterion/)
  assert.equal(review('https://github.com/u/r/commit/'+pin,{decision:'adopt',license:'MIT'}).decision,'adopt')
})
test('the 8 GB flag is reported-size-only and requires pinned single-file GGUF',()=>{
 const path='https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/'+pin+'/'
 assert.equal(candidateAssessment(review(path+'model.gguf',{bytes:8_000_000_000})).fit,'declared-size-fits')
 assert.equal(candidateAssessment(review(path+'model.gguf',{bytes:8_000_000_001})).fit,'over-limit')
 assert.equal(candidateAssessment(review(path+'model-00001-of-00002.gguf',{bytes:2})).fit,'needs-evidence')
 assert.equal(candidateAssessment(review(path+'mmproj-model.gguf',{bytes:2})).fit,'needs-evidence')
 assert.throws(()=>review(path+'model.gguf',{bytes:0.25}),/byte count/)
})
test('source notes are project-scoped, revision-checked, previewed and purged',()=>{
 const start=empty('a')
 const action={type:'save-source-idea',title:'Fixture',body:'Bounded retries',review:review('https://github.com/u/r/commit/'+pin)}
 const s=change(start,0,action,1,'id-a')
 assert.equal(JSON.parse(compileContext(s,['id-a']).text).notes[0].review.expected,'No replay after cancellation')
 assert.throws(()=>checkSnapshot(s,'b'),/stored memory/)
 assert.throws(()=>change(s,0,action,2,'id-b'),/another window/)
 assert.equal(tombstone(s).notes.length,0)
})
test('a later decision updates the same provenance note without duplication',()=>{
 const first={type:'save-source-idea',title:'Fixture',body:'Bounded retries',review:review('https://github.com/u/r/commit/'+pin)}
 const s=change(empty('a'),0,first,1,'id-a')
 assert.throws(()=>change(s,1,first,2,'other'),/already exists/)
 const next=change(s,1,{...first,type:'edit-source-idea',id:'id-a',review:{...first.review,decision:'adopt',license:'MIT'}},2,'unused')
 assert.equal(next.notes.length,1)
 assert.equal(next.notes[0].id,'id-a')
 assert.equal(next.notes[0].review.decision,'adopt')
})
test('individual social references are local input; feed URLs and adoption are rejected',()=>{
 for(const url of [
   'https://www.instagram.com/p/ABC_123/?igsh=tracking',
   'https://x.com/demo/status/12345?s=20',
   'https://www.linkedin.com/feed/update/urn:li:activity:12345/',
   'https://www.threads.com/@demo/post/XYZ_123'
 ]){
   assert.equal(classifySource(url).kind,'social-post')
   assert.equal(new URL(classifySource(url).url).search,'')
   assert.throws(()=>review(url,{decision:'adopt',license:'MIT'}),/pinned/)
 }
 assert.throws(()=>classifySource('https://x.com/home'),/individual post/)
 assert.throws(()=>classifySource('https://www.instagram.com/profile/saved/all-posts/'),/individual post/)
})
