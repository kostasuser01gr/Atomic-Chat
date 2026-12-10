import test from 'node:test'
import assert from 'node:assert/strict'
import {change,empty} from './project-memory.mjs'
import {makePreferenceComparison,runPreferenceComparison} from './local-preference-comparison.mjs'

function fixture() {
  let s=empty('comparison')
  const add=(a,id)=>s=change(s,s.revision,a,1,id)
  add({type:'add',kind:'fact',title:'Fixture',body:'Exact same evidence'},'note')
  add({type:'adaptive-settings',policy:{learning:'auto',searchRecovery:'off',refreshAfterConflict:false}},'settings')
  add({type:'adaptive-feedback',text:'Write in two bullets'},'preference')
  return s
}

test('comparison only varies active preferences, not notes, links or revision',()=>{
  const s=fixture(), plan=makePreferenceComparison(s,['note'])
  const a=JSON.parse(plan.baseline),b=JSON.parse(plan.treatment)
  assert.deepEqual(b.preferences,[{id:'preference',text:'Write in two bullets'}])
  delete b.preferences
  assert.deepEqual(a,b)
  assert.equal(s.adaptation.policy.learning,'auto')
  assert.throws(()=>makePreferenceComparison(s,[]),/Select/)
  assert.throws(()=>makePreferenceComparison({...s,adaptation:undefined},['note']),/enable/)
})

test('executes exactly two sequential calls and rechecks the boundary between them', async()=>{
  const p=makePreferenceComparison(fixture(),['note']), events=[]
  const result=await runPreferenceComparison(p,{
    verify:async()=>events.push('verified'),
    invokeLocal:async c=>{events.push(c);return c.length},
  })
  assert.deepEqual(events,['verified',p.baseline,'verified',p.treatment,'verified'])
  assert.deepEqual(result,{baseline:p.baseline.length,treatment:p.treatment.length})
})

test('cancelled, stale or failed baseline prevents the second call',async()=>{
  const p=makePreferenceComparison(fixture(),['note'])
  for(const reason of ['cancel','stale','failure']){
    let calls=0
    const c=new AbortController()
    await assert.rejects(runPreferenceComparison(p,{
      signal:c.signal,
      verify:async()=>{if(reason==='stale'&&calls)throw Error('Stale snapshot')},
      invokeLocal:async()=>{calls++;if(reason==='cancel')c.abort();if(reason==='failure')throw Error('Local request failed');return 'no partial result'},
    }))
    assert.equal(calls,1)
  }
})
