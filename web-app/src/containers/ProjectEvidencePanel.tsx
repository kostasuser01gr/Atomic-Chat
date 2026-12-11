import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { getServiceHub } from '@/hooks/useServiceHub'
import { useThreadManagementStore } from '@/hooks/useThreadManagement'
import { useThreads } from '@/hooks/useThreads'
import { useSecureEnvironments } from '@/hooks/useSecureEnvironments'
import { searchProjectEvidence, searchOrdinaryProjectEvidence, type ProjectEvidenceReport, type ProjectEvidenceThread } from '@/lib/jarvis/project-evidence.mjs'

export default function ProjectEvidencePanel({projectId, threads}: {projectId:string;threads:ProjectEvidenceThread[]}) {
  const secureProjects=useSecureEnvironments(state=>state.environments)
  const [query,setQuery]=useState('')
  const [acrossProjects,setAcrossProjects]=useState(false)
  const [report,setReport]=useState<ProjectEvidenceReport | null>(null)
  const [busy,setBusy]=useState(false)
  const [page,setPage]=useState(0)
  const [progress,setProgress]=useState('')
  const [error,setError]=useState('')
  const active=useRef<AbortController | null>(null)
  useEffect(()=>()=>{active.current?.abort();active.current=null},[])
  async function search() {
    active.current?.abort()
    const controller=new AbortController()
    active.current=controller
    setBusy(true);setError('');setReport(null);setPage(0);setProgress('')
    try {
      const policy=async()=>{
        const policies=await getServiceHub().chatExec().secureEnvironments()
        if(!policies || Object.prototype.hasOwnProperty.call(policies,projectId))throw Error('Project evidence is unavailable')
        if(controller.signal.aborted)throw Error('Search cancelled')
        return policies
      }
      const ordinary=(id:string,policies:object)=>
        Boolean(useThreadManagementStore.getState().getFolderById(id))&&!Object.prototype.hasOwnProperty.call(policies,id)
      const initial=await policy()
      const ids=acrossProjects?[...new Set(threads.flatMap(t=>{
        const id=t.metadata?.project?.id
        return id&&ordinary(id,initial)?[id]:[]
      }))]:[projectId]
      const fetch=async(id:string,owner:string)=>{
        if(!ordinary(owner,await policy())||useThreads.getState().threads[id]?.metadata?.project?.id!==owner)throw Error('Conversation scope changed')
        return getServiceHub().messages().fetchMessages(id,{strict:true})
      }
      const onProgress=(p:Pick<ProjectEvidenceReport,'scannedThreads'|'failedThreads'|'eligibleThreads'>)=>{
        if(active.current===controller)setProgress((p.scannedThreads+p.failedThreads)+'/'+p.eligibleThreads+' conversations processed')
      }
      const result=acrossProjects
        ?await searchOrdinaryProjectEvidence(ids,threads,query,fetch,controller.signal,onProgress)
        :await searchProjectEvidence(projectId,threads,query,id=>fetch(id,projectId),controller.signal,onProgress)
      const current=await policy()
      if(ids.some(id=>!ordinary(id,current))||result.results.some(row=>useThreads.getState().threads[row.threadId]?.metadata?.project?.id!==row.projectId))throw Error('Project scope changed')
      if(active.current===controller && !controller.signal.aborted)setReport(result)
    } catch {
      if(active.current===controller && !controller.signal.aborted)setError('Search could not complete. Check the project policy or query and retry.')
    } finally {
      if(active.current===controller){active.current=null;setBusy(false)}
    }
  }
  const visibleReport=report && !Object.prototype.hasOwnProperty.call(secureProjects,projectId)
    && !report.results.some(row=>Object.prototype.hasOwnProperty.call(secureProjects,row.projectId)
      ||useThreads.getState().threads[row.threadId]?.metadata?.project?.id!==row.projectId)
    ?report:null
  function clear(){
    active.current?.abort();active.current=null
    setQuery('');setReport(null);setError('');setBusy(false);setProgress('');setPage(0)
  }
  return <section className="rounded-xl border border-border p-4 mb-6 bg-card" aria-label="Project memory">
    <h2 className="text-base font-medium">Project memory · Evidence search</h2>
    <p className="text-sm text-muted-foreground mt-1">Search saved conversations in this project or across ordinary projects. Secure projects and unassigned chats are not included. No model is called.</p>
    <label className="mt-2 flex items-center gap-2 text-sm"><input type="checkbox" checked={acrossProjects} disabled={busy} onChange={event=>{clear();setAcrossProjects(event.target.checked)}} />Include other ordinary projects</label>
    <form className="flex flex-wrap gap-2 mt-3" onSubmit={event=>{event.preventDefault();void search()}}>
      <input className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm" aria-label="Search project conversations" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find previous decisions or context" />
      <Button type="submit" size="sm" disabled={busy || !query.trim()}>{busy?'Searching…':'Search'}</Button>
      <Button type="button" size="sm" variant="outline" onClick={clear}>{busy?'Cancel':'Clear'}</Button>
    </form>
    {error && <p role="alert" className="text-sm text-muted-foreground mt-2">{error}</p>}
    {busy&&progress&&<p role="status" className="text-xs">{progress}</p>}
    {visibleReport && <div className="mt-3 space-y-3">
      <p className="text-xs text-muted-foreground" role="status">{visibleReport.scannedThreads}/{visibleReport.eligibleThreads} conversations read · {visibleReport.examinedMessages} returned messages examined · {visibleReport.totalMatches} matches. Empty reads: {visibleReport.emptyThreads}; failed reads: {visibleReport.failedThreads}. {visibleReport.omittedThreads>0?` ${visibleReport.omittedThreads} older conversations were outside the cross-project limit.`:''} {visibleReport.failedThreads?'Results are incomplete because some reads failed.':'All returned messages searched; provider-level omissions may still exist.'}</p>
      {visibleReport.results.length===0 && <p className="text-sm">No matching evidence in the searched scope.</p>}
      <ul className="space-y-2">{visibleReport.results.slice(page*50,(page+1)*50).map(row=><li key={JSON.stringify([row.threadId,row.messageId])} className="rounded-md border p-3 break-words">
        <p className="text-xs font-medium">{row.threadTitle} · {row.role}{acrossProjects && ` · ${useThreadManagementStore.getState().getFolderById(row.projectId)?.name ?? 'Project'}`}</p>
        <p className="text-xs text-muted-foreground break-all">Thread: {row.threadId} · Message: {row.messageId}</p>
        <p className="text-sm mt-1 whitespace-pre-wrap">{row.excerpt}</p>
      </li>)}</ul>
      {visibleReport.results.length>0&&<div className="flex items-center gap-2 text-xs"><Button type="button" size="sm" variant="outline" disabled={page===0} onClick={()=>setPage(value=>value-1)}>Previous results</Button><span>{page*50+1}–{Math.min(visibleReport.results.length,(page+1)*50)} / {visibleReport.results.length}</span><Button type="button" size="sm" variant="outline" disabled={(page+1)*50>=visibleReport.results.length} onClick={()=>setPage(value=>value+1)}>Next results</Button></div>}
    </div>}
  </section>
}
