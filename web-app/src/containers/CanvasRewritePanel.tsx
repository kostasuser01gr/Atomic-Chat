import { useEffect, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Button } from '@/components/ui/button'
import { useModelProvider } from '@/hooks/useModelProvider'
import { getServiceHub } from '@/hooks/useServiceHub'
import { holdModel } from '@/lib/model-lifecycle'
import { acquireEmbeddingLease } from '@/lib/jarvis/knowledge-retrieval.mjs'
import { admitEmbeddingUsage } from '@/lib/jarvis/resource-admission.mjs'
import { admitLocalTarget, sameTarget, validAnswer } from '@/lib/jarvis/local-context-target.mjs'
import { readProjectMemory, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import { makeCanvasRewriteContext, parseCanvasReplacement, type CanvasSelection } from '@/lib/jarvis/project-canvas.mjs'

type Request={controller:AbortController;id?:string}
function readTarget(){
  const state=useModelProvider.getState()
  return admitLocalTarget(state.selectedProvider,state.getProviderByName(state.selectedProvider),state.selectedModel)
}
function abort(request:Request|null){
  if(!request||request.controller.signal.aborted)return
  request.controller.abort()
  if(request.id)void invoke('cancel_local_stream',{requestId:request.id}).catch(()=>undefined)
}
export default function CanvasRewritePanel({snapshot,pin,onApply,disabled}:{
  snapshot:MemorySnapshot;pin:CanvasSelection;onApply:(replacement:string)=>void;disabled:boolean
}){
  const providerName=useModelProvider(s=>s.selectedProvider)
  const model=useModelProvider(s=>s.selectedModel)
  const provider=useModelProvider(s=>s.getProviderByName(providerName))
  const target=admitLocalTarget(providerName,provider,model)
  const [instruction,setInstruction]=useState('')
  const [proposal,setProposal]=useState<{text:string;target:NonNullable<ReturnType<typeof readTarget>>}|null>(null)
  const [error,setError]=useState('')
  const [running,setRunning]=useState(false)
  const request=useRef<Request|null>(null)
  useEffect(()=>()=>{abort(request.current)},[])
  async function generate(){
    if(!target||request.current||disabled||!instruction.trim())return
    const release=acquireEmbeddingLease()
    if(!release){setError('Another local inference request is active.');return}
    const run:Request={controller:new AbortController()}
    request.current=run;setRunning(true);setError('');setProposal(null)
    let held:ReturnType<typeof holdModel>|undefined
    const signal=run.controller.signal
    try{
      const verify=async()=>{
        signal.throwIfAborted()
        const policies=await getServiceHub().chatExec().secureEnvironments()
        if(!policies||Object.prototype.hasOwnProperty.call(policies,snapshot.projectId))throw Error('Project memory unavailable')
        const fresh=await readProjectMemory(snapshot.projectId)
        if(fresh.revision!==snapshot.revision||fresh.deleted||!sameTarget(target,readTarget()))throw Error('Project or local model changed. Select the excerpt again.')
        signal.throwIfAborted()
        return fresh
      }
      const payload=makeCanvasRewriteContext(await verify(),pin,instruction)
      const admitted=admitEmbeddingUsage(await getServiceHub().hardware().getSystemUsage(),new TextEncoder().encode(payload.question+payload.context).length)
      if(!admitted.allowed)throw Error('Resource admission: '+admitted.reason)
      await verify()
      held=holdModel(target.provider,target.modelId,1800*1000)
      run.id=crypto.randomUUID()
      const answer=await invoke<unknown>('jarvis_project_completion',{...target,...payload,requestId:run.id})
      await verify()
      if(!validAnswer(answer,target))throw Error('Invalid local response')
      setProposal({text:parseCanvasReplacement(answer),target})
    }catch(failure){
      if(!signal.aborted)setError(failure instanceof Error?failure.message:typeof failure==='string'?failure:'Local request did not complete.')
    }finally{
      held?.release();release();request.current=null;setRunning(false)
    }
  }
  return <section aria-label="Local canvas rewrite" className="space-y-2 rounded border p-2">
    <p className="text-xs">Only the selected excerpt and your instruction go to the running local model. Nothing is saved automatically.</p>
    <pre className="max-h-28 overflow-auto whitespace-pre-wrap break-words text-sm">{pin.excerpt}</pre>
    <label className="block text-sm">Rewrite instruction<textarea className="block w-full rounded border bg-background p-2"
      maxLength={1024} disabled={disabled||running} value={instruction} onChange={e=>{setInstruction(e.target.value);setProposal(null);setError('')}}/></label>
    {!target&&<p className="text-xs">Select an already-running local text GGUF model up to 8 GB.</p>}
    <Button size="sm" type="button" disabled={disabled||running||!target||!instruction.trim()} onClick={()=>void generate()}>Propose local rewrite</Button>
    {running&&<Button size="sm" type="button" variant="outline" onClick={()=>{abort(request.current);setError('Local rewrite cancelled.')}}>Cancel rewrite</Button>}
    {error&&<p role="status" className="break-words text-sm">{error}</p>}
    {proposal!==null&&<div className="space-y-2">
      <p className="text-sm">Proposed replacement. Review before applying it to the draft.</p>
      <pre className="max-h-48 overflow-auto whitespace-pre-wrap break-words text-sm">{proposal.text}</pre>
      <Button size="sm" type="button" disabled={disabled||running||!sameTarget(target,proposal.target)} onClick={()=>{if(sameTarget(readTarget(),proposal.target))onApply(proposal.text)}}>Apply to draft</Button>
    </div>}
  </section>
}
