import test from 'node:test';
import assert from 'node:assert/strict';
import {empty,change,compileContext} from './project-memory.mjs';
test('context prioritizes requested ranking and preserves whole notes',()=>{let s=empty('fixture');for(const id of ['first','second','third'])s=change(s,s.revision,{type:'add',kind:'fact',title:id,body:'x'.repeat(100)},1,id);const result=compileContext(s,['third','second','first'],550);assert.deepEqual(JSON.parse(result.text).notes.map(n=>n.id),['third']);assert.equal(result.omittedNotes,2);assert.ok(result.text.length<=550)});
