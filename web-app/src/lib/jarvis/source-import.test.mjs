import test from 'node:test'
import assert from 'node:assert/strict'
import {parseSourceImport,previewSourceImport,classifySource,candidateAssessment,SOURCE_STARTER_JSONL} from './source-intake.mjs'
import {change,empty,tombstone} from './project-memory.mjs'

const source={url:'https://www.instagram.com/p/TEST/?tracking=fixture',title:'Fixture idea',idea:'Review a local UI idea',expected:'Two labeled states are visible'}
const row=(patch={})=>JSON.stringify({...source,...patch})
const batch=(...lines)=>({type:'import-source-ideas',raw:lines.join('\n')})

test('normalizes JSONL and fenced Markdown with identical provenance and no adoption',()=>{
  const text=[row(),row({url:'https://x.com/example/status/1',title:'Second'})].join('\r\n')
  assert.deepEqual(parseSourceImport(text),parseSourceImport('\x60\x60\x60jsonl\r\n'+text+'\r\n\x60\x60\x60'))
  const [first]=parseSourceImport(text)
  assert.equal(first.review.url,'https://www.instagram.com/p/TEST/')
  assert.equal(first.review.decision,'investigate')
  assert.equal(first.review.license,'')
  assert.equal(first.review.bytes,null)
})
test('rejects invalid rows without leaking pasted contents or accepting hidden fields',()=>{
  assert.throws(()=>parseSourceImport(row()+'\nBAD_EXAMPLE'),{message:'Import row 2: Invalid JSON'})
  for(const url of ['https://x.com/home','https://threads.com/saved?hl=en','https://user:trial@www.instagram.com/p/ABC/','javascript:alert(1)','https://instagram.com.example.org/p/ABC/']){
    assert.throws(()=>parseSourceImport(row({url})),/^Error: Import row 1:/)
  }
  assert.throws(()=>parseSourceImport(row({decision:'adopt'})),/requires only/)
  assert.throws(()=>parseSourceImport(''),/at least one/)
  assert.throws(()=>parseSourceImport('\x60\x60\x60jsonl\n'+row()),/Close the Markdown/)
})
test('bounds UTF-8 bytes, rows and field lengths',()=>{
  assert.throws(()=>parseSourceImport('α'.repeat(131073)),/256 KiB/)
  assert.throws(()=>parseSourceImport(Array.from({length:101},(_,i)=>row({title:String(i)})).join('\n')),/100 entries/)
  assert.throws(()=>parseSourceImport(row({expected:'a'.repeat(501)})),/500/)
})
test('rejects normalized duplicate and existing collision without writing any note',()=>{
  const p=empty('A')
  assert.throws(()=>change(p,0,batch(row(),row({url:source.url+'extra'})),1,'id'),/Duplicate/)
  const after=change(p,0,batch(row(),row({title:'Different idea'})),2,'id')
  assert.throws(()=>previewSourceImport(row(),after.notes),/already exists/)
  assert.throws(()=>change(after,1,batch(row({title:'New'}),row()),3,'other'),/already exists/)
  assert.equal(p.notes.length,0)
  assert.equal(after.notes.length,2)
  assert.equal(after.revision,1)
  assert.deepEqual(after.notes.map(n=>n.id),['id:0','id:1'])
  assert.throws(()=>change(after,0,batch(row({title:'New'})),3,'other'),{name:'ProjectMemoryConflictError'})
  assert.throws(()=>change(tombstone(after),2,batch(row({title:'New'})),3,'other'),/deleted/)
})
test('classifies HF datasets without claiming model weight admission',()=>{
  const [entry]=parseSourceImport(row({url:'https://huggingface.co/datasets/bigcode/bigcodebench/tree/'+ 'a'.repeat(40)}))
  const result=classifySource(entry.review.url)
  assert.equal(result.kind,'hf-dataset')
  assert.equal(result.project,'bigcode/bigcodebench')
  assert.equal(result.revision,'a'.repeat(40))
  assert.equal(result.file,null)
  assert.equal(candidateAssessment(entry.review).fit,null)
})

test('ships a valid opt-in public seed without preapproved actions',()=>{
  const seeded=parseSourceImport(SOURCE_STARTER_JSONL)
  assert.equal(seeded.length,4)
  assert(seeded.every(row=>row.review.decision==='investigate' && row.review.expected.trim()))
})
