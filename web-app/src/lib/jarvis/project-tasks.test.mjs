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


const source={type:'save-source-idea',title:'Feed idea',body:'Only a local note',review:{url:'https://x.com/example/status/1?tracking=removed',decision:'investigate',expected:'Check two versions',bytes:null}}
test('converting a source snapshots provenance and the criterion without executing the idea',()=>{
 const a=change(empty('x'),0,source,1,'note')
 const make={type:'task-from-source',id:'note'}
 const b=change(a,1,make,2,'task')
 assert.equal(a.tasks,undefined)
 const task=b.tasks[0]
 assert.deepEqual(task.origin,{noteId:'note',url:'https://x.com/example/status/1',decision:'investigate',brief:'Only a local note'})
 assert.equal(task.criterion,'Check two versions')
 assert.equal(task.status,'ready')
 assert.equal(task.receipt,'')
 assert.throws(()=>change(b,2,make,3,'second'),/already has a task/)
 const erased=change(b,2,{type:'remove',id:'note'},3,'unused')
 assert.equal(erased.tasks[0].origin.url,task.origin.url)
 const reimported=change(erased,3,source,4,'another')
 assert.throws(()=>change(reimported,4,{...make,id:'another'},5,'second'),/already has a task/)
})
test('conversion rejects missing/rejected/non-source notes and never crosses projects',()=>{
 const wrong=change(empty('other'),0,{...source,review:{...source.review,decision:'reject'}},1,'note')
 assert.throws(()=>change(wrong,1,{type:'task-from-source',id:'note'},2,'task'),/missing or rejected/)
 assert.throws(()=>change(empty('original'),0,{type:'task-from-source',id:'note'},2,'task'),/missing or rejected/)
})

test('Agent handoff builds reviewable text without copying an entire source note',async()=>{
 const {formatProjectTaskDraft}=await import('./project-tasks.mjs')
 const a=change(empty('x'),0,source,1,'note')
 const b=change(a,1,{type:'task-from-source',id:'note'},2,'a')
 const draft=formatProjectTaskDraft(b.tasks[0])
 assert.match(draft,/Check two versions/)
 assert.match(draft,/https:\/\/x\.com\/example\/status\/1/)
 assert.match(draft,/existing approval controls/)
 assert.doesNotMatch(draft,/Only a local note/)
 const c=change(b,2,go(1,'active'),3,'unused')
 const done=change(c,3,go(2,'done','Tests passed'),4,'unused')
 assert.throws(()=>formatProjectTaskDraft(done.tasks[0]),/completed tasks/)
})
