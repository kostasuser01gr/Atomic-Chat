import test from 'node:test'
import assert from 'node:assert/strict'
import {change,checkSnapshot,compileContext,empty,tombstone} from './project-memory.mjs'
import {changeCanvas,validateCanvas} from './project-canvas.mjs'
const create=(body='first version',title='Resume')=>({type:'canvas-create',title,body,format:'markdown'})
const save=(n,body)=>({type:'canvas-save',id:'a',base:n,body})
const restore=(n,v)=>({type:'canvas-restore',id:'a',base:n,version:v})
const initial=()=>change(empty('x'),0,create(),1,'a')

test('canvas is opt-in, revision guarded, and absent from model context',()=>{
 const state=initial()
 assert.equal(state.canvas[0].versions[0].body,'first version')
 assert.equal(empty('y').canvas,undefined)
 assert.doesNotMatch(compileContext(state,[]).text,/first version/)
 assert.throws(()=>change(state,0,save(1,'stale'),2,'unused'),{name:'ProjectMemoryConflictError'})
 assert.equal(tombstone(state).canvas,undefined)
 assert.throws(()=>checkSnapshot({...tombstone(state),canvas:[]},'x'),/deleted memory/)
})
test('restoring appends an immutable historical version',()=>{
 const state=initial()
 const second=change(state,1,save(1,'updated'),5,'unused')
 const third=change(second,2,restore(2,1),6,'unused')
 assert.deepEqual(third.canvas[0].versions.map(x=>x.body),['first version','updated','first version'])
 assert.equal(second.canvas[0].versions.length,2)
 assert.equal(state.canvas[0].versions.length,1)
 assert.throws(()=>change(second,2,save(1,'stale'),6,'unused'),/version changed/)
 assert.throws(()=>change(second,2,restore(2,5),6,'unused'),/version not found/)
 assert.throws(()=>change(second,2,save(2,'updated'),6,'unused'),/no change/)
})
test('bounds UTF-8 bytes, aggregate storage and version counts',()=>{
 assert.throws(()=>changeCanvas([],create('α'.repeat(16_385)),1,'a'),/invalid saved version/)
 const a=initial()
 assert.throws(()=>change(a,1,create('second','Resume'),2,'b'),/title already exists/)
 const twenty=Array.from({length:20},(_,i)=>({number:i+1,body:'x'+i,at:i}))
 assert.throws(()=>changeCanvas([{...a.canvas[0],versions:twenty}],save(20,'next'),21,'unused'),/version limit/)
 const large=Array.from({length:20},(_,i)=>({number:i+1,body:'x'.repeat(32768),at:i}))
 assert.throws(()=>validateCanvas([{...a.canvas[0],versions:large},{...a.canvas[0],id:'b',versions:large}]),/storage limit/)
})
test('per-document delete preserves other notes and handles stale or missing IDs',()=>{
 const a=change(initial(),1,create('other','Other'),2,'b')
 const after=change(a,2,{type:'canvas-delete',id:'a',base:1},3,'unused')
 assert.deepEqual(after.canvas.map(x=>x.id),['b'])
 assert.equal(a.canvas.length,2)
 assert.throws(()=>change(a,2,{type:'canvas-delete',id:'a',base:0},3,'unused'),/version changed/)
 assert.throws(()=>change(after,3,{type:'canvas-delete',id:'a',base:1},4,'unused'),/not found/)
})
