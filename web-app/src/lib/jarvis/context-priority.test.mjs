import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,change,compileContext} from './project-memory.mjs';
test('context prioritizes requested ranking and preserves whole notes',()=>{let s=empty('fixture');for(const id of ['first','second','third'])s=change(s,s.revision,{type:'add',kind:'fact',title:id,body:'x'.repeat(100)},1,id);const result=compileContext(s,['third','second','first'],550);assert.deepEqual(JSON.parse(result.text).notes.map(n=>n.id),['third']);assert.equal(result.omittedNotes,2);assert.ok(result.text.length<=550)});

test('complete selected context is not silently truncated by default',()=>{let s=empty('fixture');for(const id of ['one','two'])s=change(s,s.revision,{type:'add',kind:'fact',title:id,body:'μ'.repeat(14000)},1,id);s=change(s,s.revision,{type:'link',from:'one',to:'two',relation:'supports'},2,'unused');const result=compileContext(s,['two','one']);assert.equal(result.includedNotes,2);assert.equal(result.omittedNotes,0);assert.equal(result.omittedLinks,0);assert.equal(JSON.parse(result.text).notes[0].body.length,14000);assert.ok(result.text.length>28000)});
