import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { getServiceHub } from '@/hooks/useServiceHub'
import { searchProjectEvidence, type ProjectEvidenceReport, type ProjectEvidenceThread } from '@/lib/jarvis/project-evidence.mjs'

export default function ProjectEvidencePanel({projectId, threads}: {projectId:string;threads:ProjectEvidenceThread[]}) {
  const [query,setQuery]=useState('')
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
      const checkScope=async()=>{
        const policies=await getServiceHub().chatExec().secureEnvironments()
        if(!policies || Object.prototype.hasOwnProperty.call(policies,projectId))throw Error('Project evidence is unavailable')
        if(controller.signal.aborted)throw Error('Search cancelled')
      }
      await checkScope()
      const result=await searchProjectEvidence(projectId,threads,query,async id=>{await checkScope();return getServiceHub().messages().fetchMessages(id,{strict:true})},controller.signal,p=>{if(active.current===controller)setProgress((p.scannedThreads+p.failedThreads)+'/'+p.eligibleThreads+' conversations processed')})
      await checkScope()
      if(active.current===controller && !controller.signal.aborted)setReport(result)
    } catch {
      if(active.current===controller && !controller.signal.aborted)setError('Search could not complete. Check the project policy or query and retry.')
    } finally {
      if(active.current===controller){active.current=null;setBusy(false)}
    }
  }
  function clear(){
    active.current?.abort();active.current=null
    setQuery('');setReport(null);setError('');setBusy(false);setProgress('');setPage(0)
  }
  return <section className="rounded-xl border border-border p-4 mb-6 bg-card" aria-label="Project memory">
    <h2 className="text-base font-medium">Project memory · Evidence search</h2>
    <p className="text-sm text-muted-foreground mt-1">Search saved conversations in this project. Results are not sent to any model.</p>
    <form className="flex flex-wrap gap-2 mt-3" onSubmit={event=>{event.preventDefault();void search()}}>
      <input className="min-w-0 flex-1 rounded-md border bg-background px-3 py-2 text-sm" aria-label="Search project conversations" value={query} onChange={event=>setQuery(event.target.value)} placeholder="Find previous decisions or context" />
      <Button type="submit" size="sm" disabled={busy || !query.trim()}>{busy?'Searching…':'Search'}</Button>
      <Button type="button" size="sm" variant="outline" onClick={clear}>{busy?'Cancel':'Clear'}</Button>
    </form>
    {error && <p role="alert" className="text-sm text-muted-foreground mt-2">{error}</p>}
    {busy&&progress&&<p role="status" className="text-xs">{progress}</p>}
    {report && <div className="mt-3 space-y-3">
      <p className="text-xs text-muted-foreground" role="status">{report.scannedThreads}/{report.eligibleThreads} conversations read · {report.examinedMessages} returned messages examined · {report.totalMatches} matches. Empty reads: {report.emptyThreads}; failed reads: {report.failedThreads}. {report.failedThreads?'Results are incomplete because some reads failed.':'All returned messages searched; provider-level omissions may still exist.'}</p>
      {report.results.length===0 && <p className="text-sm">No matching evidence in the searched scope.</p>}
      <ul className="space-y-2">{report.results.slice(page*50,(page+1)*50).map(row=><li key={JSON.stringify([row.threadId,row.messageId])} className="rounded-md border p-3 break-words">
        <p className="text-xs font-medium">{row.threadTitle} · {row.role}</p>
        <p className="text-xs text-muted-foreground break-all">Thread: {row.threadId} · Message: {row.messageId}</p>
        <p className="text-sm mt-1 whitespace-pre-wrap">{row.excerpt}</p>
      </li>)}</ul>
      {report.results.length>0&&<div className="flex items-center gap-2 text-xs"><Button type="button" size="sm" variant="outline" disabled={page===0} onClick={()=>setPage(value=>value-1)}>Previous results</Button><span>{page*50+1}–{Math.min(report.results.length,(page+1)*50)} / {report.results.length}</span><Button type="button" size="sm" variant="outline" disabled={(page+1)*50>=report.results.length} onClick={()=>setPage(value=>value+1)}>Next results</Button></div>}
    </div>}
  </section>
}
