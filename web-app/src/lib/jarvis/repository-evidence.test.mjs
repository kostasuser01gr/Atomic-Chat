import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,change,tombstone,validateRepoEvidence,compileRepositoryContext} from './project-memory.mjs';
const manifest={"schema":"jarvis.git-tree.v1","repository":"example/demo","commit":"aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa","tree":"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb","totalEntries":1,"truncated":false,"entries":[{"path":"src/main.ts","oid":"cccccccccccccccccccccccccccccccccccccccc","mode":"100644","type":"blob"}]};
test('repository manifest scope, provenance, context and deletion',()=>{
 const state=change(empty('p'),0,{type:'import-repository',manifest},100,'unused');
 assert.equal(state.repositoryEvidence.source,'imported-unverified');
 assert.equal(state.repositoryEvidence.commit,manifest.commit);
 assert.equal(state.revision,1);
 for(const invalid of [{commit:'main'},{truncated:true},{totalEntries:2},{entries:[{...manifest.entries[0],path:'../private'}]},{entries:[{...manifest.entries[0],type:'commit'}]}])assert.throws(()=>validateRepoEvidence({...manifest,...invalid}));
 assert.throws(()=>change(state,0,{type:'clear-repository'},100,'unused'));
 assert.throws(()=>compileRepositoryContext(state,['foreign']));
 const context=compileRepositoryContext(state,['src/main.ts']);
 assert.equal(JSON.parse(context.text).entries[0].oid,manifest.entries[0].oid);
 assert.equal(JSON.parse(context.text).trust,'imported-unverified');
 assert.ok(context.text.length<=6000);
 assert.equal(tombstone(state).repositoryEvidence,undefined);
 assert.equal(change(state,1,{type:'clear-repository'},101,'unused').repositoryEvidence,undefined);
});

test('complete selected repository context has no fixed preview cap',()=>{const entries=Array.from({length:120},(_,i)=>({...manifest.entries[0],path:'src/'+i+'.ts'}));const s=change(empty('p'),0,{type:'import-repository',manifest:{...manifest,entries,totalEntries:entries.length}},1,'unused');const context=compileRepositoryContext(s,entries.map(e=>e.path));assert.equal(context.includedEntries,120);assert.equal(context.omittedEntries,0);assert.ok(context.text.length>12000)});
