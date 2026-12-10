import {pathToFileURL} from 'node:url'
import { MAX_CANDIDATE_FILE_BYTES as LIMIT } from '../web-app/src/lib/jarvis/source-intake.mjs'

const ORIGIN='http://127.0.0.1:11434'
const fixtures=Object.freeze([
  ['In JavaScript, what does JSON.stringify([undefined, null, 0]) return? Give the three array members as JSON.', [null,null,0]],
  ['In JavaScript, give the returned array from [3, 1, 2].filter(x => x > 1).map(x => x * 2).', [6,4]],
  ['Starting with {"a":1,"b":2}, apply the patch {"a":3} as a shallow object merge. Return the resulting object.', {a:3,b:2}],
])
const demand=(ok,message)=>{if(!ok)throw Error(message)}
const positive=x=>Number.isSafeInteger(x)&&x>0
const absent=(x)=>x===undefined?null:x
function equalJson(a,b){
  if(Object.is(a,b))return true
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false
  return Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)&&equalJson(a[k],b[k]))
}
function p95(values){
  if(!values.length)return null
  return [...values].sort((a,b)=>a-b)[Math.ceil(values.length*.95)-1]
}
async function request(fetcher,path,body){
  const response=await fetcher(ORIGIN+path,{redirect:'error',signal:AbortSignal.timeout(90_000),...(body===undefined?{}:{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})})
  if(!response.ok){
    await response.body?.cancel()
    throw Error(`Ollama ${path} returned HTTP ${response.status}`)
  }
  demand(response.body,'Ollama response has no body')
  const reader=response.body.getReader(), chunks=[]
  let bytes=0
  try {
    while(true){
      const {done,value}=await reader.read()
      if(done)break
      bytes+=value.byteLength
      demand(bytes<=524_288,'Ollama response exceeds 512 KiB')
      chunks.push(value)
    }
  } catch(error){await reader.cancel().catch(()=>{});throw error}
  finally{reader.releaseLock()}
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}
export async function benchmarkLocalCoder(name,fetcher=globalThis.fetch){
  demand(typeof name==='string'&&/^[\w][\w.\-/]{0,179}:[\w.\-]{1,60}$/.test(name),'Use one installed Ollama model with its explicit tag')
  const installed=async()=>{
    const result=await request(fetcher,'/api/tags')
    demand(Array.isArray(result.models),'Ollama model inventory is invalid')
    const entry=result.models.find(m=>m.name===name)
    demand(entry,'Model not installed locally; nothing was downloaded')
    demand(/^(?:sha256:)?[a-f0-9]{64}$/.test(entry.digest??'')&&positive(entry.size)&&entry.size<=LIMIT,
      'Installed model must have a digest and reported disk size at or below 8 GB')
    return entry
  }
  const model=await installed(), samples=[]
  for(let trial=0;trial<2;trial++){
    for(let i=0;i<fixtures.length;i++){
      const [question,expected]=fixtures[i]
      const start=performance.now()
      const result=await request(fetcher,'/api/generate',{model:name,prompt:question+' Return only JSON in the form {"answer":RESULT}.',
        stream:false,format:'json',options:{num_ctx:2048,num_predict:96,temperature:0,seed:42}})
      demand(result.done===true&&result.model===name&&typeof result.response==='string','Invalid Ollama generation receipt')
      let correct=false
      try{
        const parsed=JSON.parse(result.response)
        correct=!!parsed&&Object.keys(parsed).length===1&&Object.hasOwn(parsed,'answer')&&equalJson(parsed.answer,expected)
      }catch{ /* Invalid JSON is a scored failure, not a passed result. */ }
      samples.push({trial,fixture:i+1,correct,elapsedMs:Math.round(performance.now()-start),
        loadMs:positive(result.load_duration)?Math.round(result.load_duration/1e6):null,
        generatedTokens:positive(result.eval_count)?result.eval_count:null})
    }
  }
  const runtime=await request(fetcher,'/api/ps')
  demand(Array.isArray(runtime.models),'Ollama loaded model inventory is invalid')
  const active=runtime.models.find(m=>m.name===name&&m.digest===model.digest)
  const checked=await installed()
  demand(checked.digest===model.digest&&checked.size===model.size,'Model changed during benchmark; discard results')
  return {schema:1,model:name,digest:model.digest,reportedDiskBytes:model.size,
    reportedLoadedBytes:Number.isSafeInteger(active?.size)&&active.size>=0?active.size:null,
    reportedGpuBytes:Number.isSafeInteger(active?.size_vram)&&active.size_vram>=0?active.size_vram:null,
    contextTokens:2048,seed:42,correct:samples.filter(x=>x.correct).length,total:samples.length,
    p95Ms:p95(samples.map(x=>x.elapsedMs)),samples,
    limits:{peakSystemRamBytes:null,guaranteedColdStart:false,executesGeneratedCode:false}}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
  try{
    demand(process.argv.length===3,'Usage: node scripts/jarvis-local-coder-benchmark.mjs model:tag')
    const report=await benchmarkLocalCoder(process.argv[2])
    console.log(JSON.stringify(report,null,2))
    if(report.correct!==report.total)process.exitCode=2
  }catch(error){console.error(error.message);process.exitCode=1}
}
