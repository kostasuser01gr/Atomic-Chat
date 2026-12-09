import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Button } from '@/components/ui/button'
import { holdModel } from '@/lib/model-lifecycle'
import { acquireEmbeddingLease } from '@/lib/jarvis/knowledge-retrieval.mjs'
import { useModelProvider } from '@/hooks/useModelProvider'
import { getServiceHub } from '@/hooks/useServiceHub'
import { compileContext, readProjectMemory, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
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
  const [busy,setBusy]=useState(false)
  const mounted=useRef(false)
  const active=useRef<{id:string;cancelled:boolean;started:boolean}|null>(null)
  const cancel=()=>{
    const request=active.current
    if(!request||request.cancelled)return
    request.cancelled=true
    if(request.started)void invoke('cancel_local_stream',{requestId:request.id}).catch(()=>undefined)
  }
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;cancel()}},[])
  async function ask(){
    if(!target||busy||disabled||requestInFlight||!question.trim())return
    const pinned=target
    const release=acquireEmbeddingLease()
    if(!release){setError('A local knowledge inference request is already active.');return}
    requestInFlight=true;setBusy(true);setError('');setAnswer(null)
    const request={id:crypto.randomUUID(),cancelled:false,started:false};active.current=request
    const hold=holdModel(pinned.provider,pinned.modelId,1800*1000)
    try{
      const current=await fresh(snapshot)
      const compiled=compileContext(current,selected)
      if(!compiled.includedNotes)throw Error('Select project notes first')
      const admission=admitEmbeddingUsage(await getServiceHub().hardware().getSystemUsage(),new TextEncoder().encode(compiled.text+question).length)
      if(!admission.allowed)throw Error('Resource admission: '+admission.reason)
      await fresh(snapshot)
      if(request.cancelled)throw Error('Local memory request cancelled')
      if(!sameTarget(pinned,currentTarget())||!mounted.current)throw Error('Local model selection changed')
      request.started=true
      const response=await invoke<unknown>('jarvis_project_completion',{
        provider:pinned.provider,modelId:pinned.modelId,sizeBytes:pinned.sizeBytes,question:question.trim(),context:compiled.text,requestId:request.id
      })
      if(request.cancelled)throw Error('Local memory request cancelled')
      await fresh(snapshot)
      if(!sameTarget(pinned,currentTarget())||!validAnswer(response,pinned))throw Error('Local model changed or response was invalid')
      if(mounted.current)setAnswer(response)
    }catch(error){if(mounted.current)setError(request.cancelled?'Local memory request cancelled':error instanceof Error?error.message:typeof error==='string'?error:'Local request did not complete. No fallback was attempted.')}
    finally{hold.release();release();active.current=null;requestInFlight=false;if(mounted.current)setBusy(false)}
  }
  return <section aria-label="Ask local model with selected memory" className="space-y-2 border rounded-md p-3">
    <h3 className="text-sm font-medium">Ask local model with selected memory</h3>
    <p className="text-xs text-muted-foreground">Explicit one-shot request to the selected, already-running text-only GGUF model. No chat draft, tools, automatic model start, cloud fallback or saved answer. The native route verifies the actual single weight file size, uses loopback only, counts the rendered prompt with the running model tokenizer and uses its actual context window. Requests use the existing local chat inactivity budget and can be cancelled.</p>
    <p className="text-xs break-all">{target ? target.provider+' · '+target.modelId+' · '+target.sizeBytes+' bytes' : 'Select an installed llama.cpp GGUF model with known size up to 8 GB.'}</p>
    <textarea aria-label="Local memory question" className="block w-full border rounded bg-background p-2 text-sm" rows={2} disabled={disabled||busy} value={question} onChange={event=>{setQuestion(event.target.value);setAnswer(null);setError('')}}/>
    <Button size="sm" type="button" disabled={disabled||busy||!target||!question.trim()} onClick={()=>void ask()}>{busy?'Asking local model…':'Ask selected local model'}</Button>
    {busy&&<Button size="sm" type="button" variant="outline" onClick={cancel}>Cancel local request</Button>}
    {error&&<p role="alert" className="text-sm break-words">{error}</p>}
    {answer&&<div className="space-y-1">
      <p className="text-xs text-muted-foreground">{answer.provider} · {answer.model_id}{answer.finish_reason==='length'?' · model context output budget reached':''} · {answer.prompt_tokens}/{answer.context_tokens} prompt tokens · {answer.output_budget} available output tokens</p>
      <p className="text-sm whitespace-pre-wrap break-words">{answer.text}</p>
    </div>}
  </section>
}
