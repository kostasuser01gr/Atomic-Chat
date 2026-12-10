import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Button } from '@/components/ui/button'
import { holdModel } from '@/lib/model-lifecycle'
import { acquireEmbeddingLease } from '@/lib/jarvis/knowledge-retrieval.mjs'
import { useModelProvider } from '@/hooks/useModelProvider'
import { getServiceHub } from '@/hooks/useServiceHub'
import { compileContext, readProjectMemory, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import { activeAdaptiveRules } from '@/lib/jarvis/adaptive-project.mjs'
import { makePreferenceComparison, runPreferenceComparison } from '@/lib/jarvis/local-preference-comparison.mjs'
import { admitEmbeddingUsage } from '@/lib/jarvis/resource-admission.mjs'
import { admitLocalTarget, sameTarget, validAnswer, type LocalAnswer } from '@/lib/jarvis/local-context-target.mjs'

let requestInFlight = false
function currentTarget(){
  const s=useModelProvider.getState()
  return admitLocalTarget(s.selectedProvider,s.getProviderByName(s.selectedProvider),s.selectedModel)
}
async function fresh(snapshot: MemorySnapshot){
  const hub=getServiceHub()
  const policies=await hub.chatExec().secureEnvironments()
  if(!policies||Object.prototype.hasOwnProperty.call(policies,snapshot.projectId))throw Error('Project memory unavailable')
  const current=await readProjectMemory(snapshot.projectId)
  if(current.deleted||current.revision!==snapshot.revision)throw Error('Memory changed. Reload before asking.')
  return current
}
export default function LocalContextPanel({snapshot,selected,disabled}:{snapshot:MemorySnapshot;selected:string[];disabled:boolean}){
  const providerName=useModelProvider(s=>s.selectedProvider)
  const model=useModelProvider(s=>s.selectedModel)
  const provider=useModelProvider(s=>s.getProviderByName(providerName))
  const target=admitLocalTarget(providerName,provider,model)
  const [question,setQuestion]=useState('')
  const [answer,setAnswer]=useState<LocalAnswer|null>(null)
  const [error,setError]=useState('')
  const [comparison,setComparison]=useState<{baseline:LocalAnswer;treatment:LocalAnswer}|null>(null)
  const [testing,setTesting]=useState(false)
  const preferenceCount=activeAdaptiveRules(snapshot).length
  const [busy,setBusy]=useState(false)
  const mounted=useRef(false)
  const active=useRef<{id:string|null;controller:AbortController}|null>(null)
  const cancel=()=>{
    const request=active.current
    if(!request||request.controller.signal.aborted)return
    request.controller.abort()
    if(request.id)void invoke('cancel_local_stream',{requestId:request.id}).catch(()=>undefined)
  }
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;cancel()}},[])
  async function ask(compare=false){
    if(!target||busy||disabled||requestInFlight||!question.trim())return
    const pinned=target, questionText=question.trim()
    const release=acquireEmbeddingLease()
    if(!release){setError('A local knowledge inference request is already active.');return}
    requestInFlight=true;setBusy(true);setTesting(compare);setError('');setAnswer(null);setComparison(null)
    const request:{id:string|null;controller:AbortController}={id:null,controller:new AbortController()}
    active.current=request
    let hold:ReturnType<typeof holdModel>|undefined
    const signal=request.controller.signal
    async function verify(){
      signal.throwIfAborted()
      await fresh(snapshot)
      signal.throwIfAborted()
      if(!sameTarget(pinned,currentTarget())||!mounted.current)throw Error('Local model selection changed')
    }
    async function infer(context:string):Promise<LocalAnswer>{
      const admission=admitEmbeddingUsage(await getServiceHub().hardware().getSystemUsage(),new TextEncoder().encode(context+questionText).length)
      if(!admission.allowed)throw Error('Resource admission: '+admission.reason)
      await verify()
      const requestId=crypto.randomUUID()
      request.id=requestId
      try{
        const response=await invoke<unknown>('jarvis_project_completion',{
          provider:pinned.provider,modelId:pinned.modelId,sizeBytes:pinned.sizeBytes,question:questionText,context,requestId
        })
        await verify()
        if(!validAnswer(response,pinned))throw Error('Local model changed or response was invalid')
        return response
      }finally{if(request.id===requestId)request.id=null}
    }
    try{
      hold=holdModel(pinned.provider,pinned.modelId,1800*1000)
      const current=await fresh(snapshot)
      if(compare){
        const plan=makePreferenceComparison(current,selected)
        const pair=await runPreferenceComparison(plan,{verify,signal,invokeLocal:infer})
        if(mounted.current&&!signal.aborted)setComparison(pair)
      }else{
        const compiled=compileContext(current,selected)
        if(!compiled.includedNotes)throw Error('Select project notes first')
        const result=await infer(compiled.text)
        if(mounted.current&&!signal.aborted)setAnswer(result)
      }
    }catch(error){if(mounted.current)setError(signal.aborted?'Local memory request cancelled':error instanceof Error?error.message:typeof error==='string'?error:'Local request did not complete. No fallback was attempted.')}
    finally{hold?.release();release();active.current=null;requestInFlight=false;if(mounted.current){setBusy(false);setTesting(false)}}
  }
  return <section aria-label="Ask local model with selected memory" className="space-y-2 border rounded-md p-3">
    <h3 className="text-sm font-medium">Ask local model with selected memory</h3>
    <p className="text-xs text-muted-foreground">Explicit one-shot request to the selected, already-running text-only GGUF model. No chat draft, tools, automatic model start, cloud fallback or saved answer. The native route verifies the actual single weight file size, uses loopback only, counts the rendered prompt with the running model tokenizer and uses its actual context window. Requests use the existing local chat inactivity budget and can be cancelled.</p>
    <p className="text-xs break-all">{target ? target.provider+' · '+target.modelId+' · '+target.sizeBytes+' bytes' : 'Select an installed llama.cpp GGUF model with known size up to 8 GB.'}</p>
    <textarea aria-label="Local memory question" className="block w-full border rounded bg-background p-2 text-sm" rows={2} disabled={disabled||busy} value={question} onChange={event=>{setQuestion(event.target.value);setAnswer(null);setComparison(null);setError('')}}/>
    <Button size="sm" type="button" disabled={disabled||busy||!target||!question.trim()} onClick={()=>void ask()}>{busy&&!testing?'Asking local model…':'Ask selected local model'}</Button>
    <Button size="sm" type="button" variant="outline" disabled={disabled||busy||!target||!question.trim()||!preferenceCount||!selected.length} onClick={()=>void ask(true)}>{testing?'Comparing two local answers…':'Compare without / with learned preferences'}</Button>
    <p className="text-xs text-muted-foreground">Comparison runs twice locally, in order, and does not change or save your rules. The same model can vary between runs.</p>
    {busy&&<Button size="sm" type="button" variant="outline" onClick={cancel}>Cancel local request</Button>}
    {comparison&&<div aria-label="Local comparison results" className="grid gap-2 sm:grid-cols-2">
      {([[comparison.baseline,'Without learned preferences'],[comparison.treatment,'With learned preferences']] as const).map(([result,label])=><article key={label} className="space-y-1 rounded border p-2">
        <h4 className="text-sm font-medium">{label}</h4>
        <p className="text-xs text-muted-foreground">{result.prompt_tokens}/{result.context_tokens} prompt tokens · {result.finish_reason}</p>
        <p className="text-sm whitespace-pre-wrap break-words">{result.text}</p>
      </article>)}
    </div>}
    {error&&<p role="alert" className="text-sm break-words">{error}</p>}
    {answer&&<div className="space-y-1">
      <p className="text-xs text-muted-foreground">{answer.provider} · {answer.model_id}{answer.finish_reason==='length'?' · model context output budget reached':''} · {answer.prompt_tokens}/{answer.context_tokens} prompt tokens · {answer.output_budget} available output tokens</p>
      <p className="text-sm whitespace-pre-wrap break-words">{answer.text}</p>
    </div>}
  </section>
}
