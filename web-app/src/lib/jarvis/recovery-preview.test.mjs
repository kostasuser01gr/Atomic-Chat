import test from 'node:test'
import assert from 'node:assert/strict'
import {change,empty,tombstone} from './project-memory.mjs'
import {previewSearchRecovery} from './knowledge-retrieval.mjs'
test('simulates both recovery policies using actual local ranking without changing settings',()=>{
 let s=empty('fixture')
 s=change(s,s.revision,{type:'add',kind:'fact',title:'Επαναφορά',body:'Έλεγχος'},1,'yes')
 s=change(s,s.revision,{type:'add',kind:'fact',title:'Τιμή',body:'Δοκιμή'},1,'no')
 s=change(s,s.revision,{type:'adaptive-settings',policy:{learning:'off',searchRecovery:'off',refreshAfterConflict:false}},1,'unused')
 const old=structuredClone(s)
 assert.deepEqual(previewSearchRecovery(s,'επαναφορα'),{without:{outcome:'stopped',matches:0},with:{outcome:'lexical',matches:1},current:'off'})
 assert.equal(previewSearchRecovery(s,'άσχετο').with.matches,0)
 assert.deepEqual(s,old)
 assert.throws(()=>previewSearchRecovery(tombstone(s),'Επαναφορά'),/deleted/)
 const c=new AbortController();c.abort()
 assert.throws(()=>previewSearchRecovery(s,'query',c.signal))
})
