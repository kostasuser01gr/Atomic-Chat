import test from 'node:test'
import assert from 'node:assert/strict'
import { adaptivePolicy, activeAdaptiveRules, canRecoverSearch, canRefreshConflict } from './adaptive-project.mjs'
import { change, checkSnapshot, compileContext, empty, tombstone } from './project-memory.mjs'

const changeIt = (s,a,id='rule-1') => change(s,s.revision,a,1,id)
const settings = (s, learning, searchRecovery='lexical', refreshAfterConflict=false) =>
  changeIt(s,{type:'adaptive-settings',policy:{learning,searchRecovery,refreshAfterConflict}})
const teach=(s,text='Use bullet points',id)=>changeIt(s,{type:'adaptive-feedback',text},id)

test('legacy records have learning off and retain existing search fallback',()=>{
  const s=empty('legacy')
  assert.deepEqual(adaptivePolicy(s),{learning:'off',searchRecovery:'lexical',refreshAfterConflict:false})
  assert.throws(()=>teach(s),/learning is off/)
  assert.equal(compileContext(s,[]).includedPreferences,undefined)
})
test('review does not use a pending correction until explicitly enabled',()=>{
  let s=teach(settings(empty('a'),'review'))
  assert.equal(s.adaptation.rules[0].state,'pending')
  assert.equal(JSON.parse(compileContext(s,[]).text).preferences,undefined)
  s=changeIt(s,{type:'adaptive-rule-state',id:'rule-1',status:'active'})
  assert.deepEqual(JSON.parse(compileContext(s,[]).text).preferences,[{id:'rule-1',text:'Use bullet points'}])
  s=changeIt(s,{type:'adaptive-edit',id:'rule-1',text:'Use two bullet points'})
  assert.equal(s.adaptation.rules[0].state,'pending')
})
test('auto adds only expressly taught feedback to the reviewed context of its own project',()=>{
  const s=teach(settings(empty('a'),'auto'))
  assert.equal(compileContext(s,[]).includedPreferences,1)
  assert.deepEqual(activeAdaptiveRules(empty('b')),[])
  assert.throws(()=>teach(s,' USE  BULLET POINTS ','rule-2'),/duplicate/)
  const off=settings(s,'off')
  assert.equal(activeAdaptiveRules(off).length,0)
  assert.equal(off.adaptation.rules.length,1)
  const removed=changeIt(s,{type:'adaptive-remove',id:'rule-1'})
  assert.equal(activeAdaptiveRules(removed).length,0)
})
test('budget omission is explicit; deletion removes policy and feedback',()=>{
  let s=teach(settings(empty('a'),'auto'),'long '.repeat(60))
  const min=compileContext({...s,adaptation:undefined},[]).text.length
  assert.equal(compileContext(s,[],min).omittedPreferences,1)
  s=tombstone(s)
  assert.equal(s.adaptation,undefined)
  assert.deepEqual(activeAdaptiveRules(s),[])
  assert.throws(()=>checkSnapshot({...s,adaptation:{policy:adaptivePolicy(s),rules:[]}},'a'),/deleted memory/)
})
test('recovery policy is separate; cancelled searches and storage errors never auto-retry',()=>{
  const s=settings(empty('a'),'off','off',true)
  assert.equal(canRecoverSearch(s),false)
  const c=new AbortController(); c.abort()
  assert.equal(canRecoverSearch(empty('a'),c.signal),false)
  assert.equal(canRefreshConflict(s,Error('Storage corruption')),false)
  assert.throws(()=>change(s,s.revision-1,{type:'adaptive-settings',policy:adaptivePolicy(s)},1,'x'), e=>canRefreshConflict(s,e))
  assert.equal(s.adaptation.rules.length,0)
})
