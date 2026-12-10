import test from 'node:test'
import assert from 'node:assert/strict'
import {change,compileContext,empty,tombstone} from './project-memory.mjs'
const create={type:'task-create',title:'Fixture',criterion:'A repeatable test passes'}
const go=(base,status,receipt='')=>({type:'task-transition',id:'a',base,status,receipt})
test('task transitions require a blocker reason or completion evidence',()=>{
 const a=change(empty('x'),0,create,1,'a')
 assert.throws(()=>change(a,1,go(1,'done','test'),2,'unused'),/invalid status/)
 assert.throws(()=>change(a,1,go(1,'blocked'),2,'unused'),/blocker is required/)
 const b=change(a,1,go(1,'active'),2,'unused')
 assert.throws(()=>change(b,2,go(2,'done'),3,'unused'),/evidence is required/)
 const c=change(b,2,go(2,'done','Tests 1–3 passed'),3,'unused')
 assert.equal(c.tasks[0].receipt,'Tests 1–3 passed')
 assert.equal(change(c,3,go(3,'ready'),4,'unused').tasks[0].receipt,'')
})
test('task concurrency, no auto context, no resurrection',()=>{
 const a=change(empty('x'),0,create,1,'a')
 assert.throws(()=>change(a,0,go(1,'active'),2,'unused'),{name:'ProjectMemoryConflictError'})
 assert.throws(()=>change(a,1,go(0,'active'),2,'unused'),/task changed/)
 assert.throws(()=>change(a,1,create,2,'b'),/already exists/)
 assert.doesNotMatch(compileContext(a,[]).text,/repeatable/)
 assert.equal(empty('y').tasks,undefined)
 assert.equal(tombstone(a).tasks,undefined)
 assert.throws(()=>change(tombstone(a),2,create,3,'b'),/deleted/)
})
