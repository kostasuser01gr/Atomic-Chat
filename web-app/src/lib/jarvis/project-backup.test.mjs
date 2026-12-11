import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {empty,change,tombstone,exportProjectBackup,inspectProjectBackup,PROJECT_BACKUP_MAX_BYTES} from './project-memory.mjs'

const pack=state=>{
 const payload=JSON.stringify(state)
 return JSON.stringify({schema:'jarvis.project-memory-backup.v1',sha256:createHash('sha256').update(payload).digest('hex'),payload})
}
test('backup preserves Unicode exactly and rejects truncated or altered payloads',async()=>{
 const state=change(empty('notes'),0,{type:'add',kind:'fact',title:'Ελληνικά 🌿',body:'Κείμενο'},1,'test')
 const raw=await exportProjectBackup(state)
 assert.deepEqual(await inspectProjectBackup(raw),state)
 await assert.rejects(inspectProjectBackup(raw.replace('Κείμενο','Αλλαγή')),/integrity/)
 await assert.rejects(inspectProjectBackup(raw.slice(0,-1)),SyntaxError)
})
test('checksum alone cannot make invalid, deleted, unknown, or oversized data restorable',async()=>{
 const state=empty('notes')
 await assert.rejects(inspectProjectBackup(pack({...state,deleted:true})),/Unsupported backup state/)
 await assert.rejects(inspectProjectBackup(pack({...state,externalSecrets:['secret']})),/Unsupported backup state/)
 await assert.rejects(inspectProjectBackup(pack({...state,links:[{from:'missing',to:'other',relation:'supports'}]})),/Invalid stored link/)
 await assert.rejects(exportProjectBackup(tombstone(state)),/Unsupported backup state/)
 await assert.rejects(inspectProjectBackup('0'.repeat(PROJECT_BACKUP_MAX_BYTES+1)),/Invalid backup size/)
})
