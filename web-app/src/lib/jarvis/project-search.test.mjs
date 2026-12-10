import test from 'node:test'
import assert from 'node:assert/strict'
import {searchProject} from './project-search.mjs'
const state={projectId:'a',deleted:false,notes:[
 {id:'n',title:'Εργασίες',body:'Έλεγχος μνήμης και rollback',updatedAt:1},
 {id:'s',title:'Αναφορά',body:'Μικρή πρόταση',updatedAt:2,review:{expected:'Έλεγχος rollback',url:'https://github.com/x/y'}}],
 tasks:[{id:'t',title:'Έλεγχος rollout',criterion:'Να ολοκληρωθεί rollback',receipt:'',updatedAt:3}],
 canvas:[{id:'c',title:'Canvas',versions:[{body:'secret-older-only',at:2},{body:'Νέος έλεγχος rollback',at:4}]}],
 checkpoint:{goal:'Release',blockers:'Έλεγχος rollback',next:'Verify',updatedAt:5}}
test('search combines types with stable title-first ranking and normalized Greek',()=>{
 const actual=searchProject(state,'ελεγχος rollback')
 assert.equal(actual.matched,5)
 assert.equal(actual.hits[0].kind,'task')
 assert.equal(searchProject(state,'μνημησ','note').hits[0].key,'n')
 assert.equal(searchProject(state,'rollback','canvas').hits.length,1)
 assert.equal(searchProject(state,'older-only').hits.length,0)
})
test('query and output are bounded and never cross the supplied snapshot',()=>{
 assert.throws(()=>searchProject({...state,deleted:true},'test'),/unavailable/)
 assert.throws(()=>searchProject(state,'a'.repeat(161)),/Invalid/)
 assert.deepEqual(searchProject(state,'   ').hits,[])
 assert.equal(searchProject({...state,notes:[],tasks:[],checkpoint:undefined,canvas:[]},'rollback').matched,0)
 const many={...state,notes:Array.from({length:510},(_,i)=>({id:'c'+i,title:'needle',body:'result',updatedAt:i}))}
 const found=searchProject(many,'needle')
 assert.equal(found.cappedNotes,true);assert.equal(found.matched,500);assert.equal(found.hits.length,40)
 assert.equal(found.hits[0].key,'c509')
})
