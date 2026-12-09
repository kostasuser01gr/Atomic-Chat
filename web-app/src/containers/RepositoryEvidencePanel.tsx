import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import RepositoryGraphPanel from '@/containers/RepositoryGraphPanel'
import { getServiceHub } from '@/hooks/useServiceHub'
import { getBaselineEmbeddingCatalog } from '@/services/embedding-catalog-registry'
import { acquireEmbeddingLease, readyEmbedding, sameEmbedding } from '@/lib/jarvis/knowledge-retrieval.mjs'
import { admitEmbeddingUsage, estimateEmbeddingPayload } from '@/lib/jarvis/resource-admission.mjs'
import { verifySourceBlobs, searchRepositorySources, semanticSourceSearch, compileSourceContext, type SourceHit, type SourceSelection } from '@/lib/jarvis/repository-source.mjs'
import { compileRepositoryContext, validateRepoEvidence, readProjectMemory, type MemoryAction, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

export default function RepositoryEvidencePanel({ snapshot, busy, onChange, onCopy, onCopySource }: {
  snapshot: MemorySnapshot; busy: boolean; onChange: (action: MemoryAction)=>void; onCopy: (paths:string[])=>Promise<void>; onCopySource:(selections:SourceSelection[])=>Promise<void>
}) {
  const [raw,setRaw]=useState('')
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState<string[]>([])
  const [error,setError]=useState('')
  const [copying,setCopying]=useState(false)
  const [importing,setImporting]=useState(false)
  const [sourceQuery,setSourceQuery]=useState('')
  const [sourceHits,setSourceHits]=useState<SourceHit[]>([])
  const [sourceSelected,setSourceSelected]=useState<SourceSelection[]>([])
  const [sourcePage,setSourcePage]=useState(0)
  const [pathPage,setPathPage]=useState(0)
  const [semanticBusy,setSemanticBusy]=useState(false)
  const [sourceStatus,setSourceStatus]=useState('')
  const [sourceMode,setSourceMode]=useState<'lexical'|'semantic'>('lexical')
  const semanticAbort=useRef<AbortController|null>(null)
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;semanticAbort.current?.abort()}},[])
  const manifest=snapshot.repositoryEvidence
  async function searchSemantic() {
    if(!manifest||busy||semanticAbort.current||!sourceQuery.trim())return
    const hub=getServiceHub(),service=hub.embedding()
    const release=service.isSupported()?acquireEmbeddingLease():null
    if(!release){setError('Local embedding service unavailable or busy.');return}
    const controller=new AbortController();semanticAbort.current=controller
    setSemanticBusy(true);setError('');setSourceStatus('');setSourceHits([]);setSourceSelected([]);setSourcePage(0);setSourceMode('semantic')
    const fresh=async()=>{
      if(controller.signal.aborted)throw Error('Source search cancelled')
      const policies=await hub.chatExec().secureEnvironments()
      if(!policies||Object.prototype.hasOwnProperty.call(policies,snapshot.projectId))throw Error('Project memory unavailable')
      const current=await readProjectMemory(snapshot.projectId)
      if(current.deleted||current.revision!==snapshot.revision)throw Error('Project memory changed. Reload before searching.')
      if(controller.signal.aborted)throw Error('Source search cancelled')
    }
    try{
      await fresh()
      const catalog=getBaselineEmbeddingCatalog().models
      const ready=readyEmbedding(await service.getStatus(),catalog)
      if(!ready)throw Error('No eligible ready local embedding model')
      const result=await semanticSourceSearch(manifest,sourceQuery,ready,async request=>{
        await fresh()
        const admission=admitEmbeddingUsage(await hub.hardware().getSystemUsage(),estimateEmbeddingPayload(request,ready.dims))
        if(!admission.allowed)throw Error('Resource admission: '+admission.reason)
        if(!sameEmbedding(ready,readyEmbedding(await service.getStatus(),catalog)))throw Error('Local embedding session changed')
        if(controller.signal.aborted)throw Error('Source search cancelled')
        const reply=await service.embed(request)
        if(!sameEmbedding(ready,readyEmbedding(await service.getStatus(),catalog)))throw Error('Local embedding session changed')
        return reply
      },{signal:controller.signal,onProgress:progress=>{
        if(mounted.current)setSourceStatus(progress.lines+' lines ranked · '+progress.segments+' segments processed')
      }})
      await fresh()
      if(mounted.current){setSourceHits(result.results);setSourceStatus('Complete local semantic search · '+result.lines+' lines · '+result.segments+' segments · '+ready.modelId)}
    }catch(error){
      if(mounted.current){setSourceHits([]);setSourceStatus('');setError(error instanceof Error?error.message:'Semantic source search did not complete')}
    }finally{
      release();semanticAbort.current=null
      if(mounted.current)setSemanticBusy(false)
    }
  }
  const rows=manifest?.entries.filter(entry=>entry.path.toLowerCase().includes(query.toLowerCase()))??[]
  const preview=manifest&&selected.length?compileRepositoryContext(snapshot,selected):null
  async function importManifest() {
    if(importing||busy)return
    setImporting(true)
    try {
      const parsed=validateRepoEvidence(JSON.parse(raw))
      if(manifest&&!window.confirm('Replace existing repository evidence?'))return
      const checked=await verifySourceBlobs(parsed)
      setError('');onChange({type:'import-repository',manifest:checked})
    }catch(error){setError(error instanceof Error?error.message:'Invalid manifest')}
    finally{setImporting(false)}
  }
  return <section className="space-y-2 border rounded-md p-3" aria-label="Repository provenance">
    <h3 className="text-sm font-medium">Repository evidence</h3>
    <p className="text-xs text-muted-foreground">Import a Git tree manifest exported from a full commit SHA. All tracked paths and object IDs; optionally selected committed text blobs. Imported tree provenance is not independently verified here. Source blob hashes are checked at import. Review filenames and source text before importing or sharing.</p>
    <textarea aria-label="Git manifest JSON" value={raw} rows={3} disabled={busy} onChange={event=>setRaw(event.target.value)} className="block w-full border rounded bg-background p-2 text-sm"/>
    <Button size="sm" type="button" disabled={busy||importing||!raw.trim()} onClick={()=>void importManifest()}>Import Git manifest</Button>
    {error&&<p role="alert" className="text-sm">{error}</p>}
    {manifest&&<>
      <p className="text-sm font-medium break-all">{manifest.repository} · {manifest.commit}</p>
      <p className="text-xs text-muted-foreground">Imported, unverified · {manifest.entries.length}/{manifest.totalEntries} tracked entries{manifest.truncated?' · truncated':''}</p>
      <input aria-label="Filter repository paths" value={query} disabled={busy} onChange={event=>{setQuery(event.target.value);setPathPage(0)}} className="w-full border rounded bg-background p-2 text-sm"/>
      <ul className="max-h-60 overflow-auto space-y-1">{rows.slice(pathPage*50,(pathPage+1)*50).map(entry=><li key={entry.path} className="text-xs break-all">
        <label className="flex items-start gap-2"><input type="checkbox" checked={selected.includes(entry.path)} disabled={busy} onChange={event=>setSelected(old=>event.target.checked?[...old,entry.path]:old.filter(path=>path!==entry.path))}/>{entry.path} · {entry.oid}</label>
      </li>)}</ul>
      <div className="flex items-center gap-2 text-xs">
        <Button size="sm" type="button" variant="outline" disabled={pathPage===0} onClick={()=>setPathPage(page=>page-1)}>Previous paths</Button>
        <span>{rows.length?pathPage*50+1:0}–{Math.min(rows.length,(pathPage+1)*50)} / {rows.length}</span>
        <Button size="sm" type="button" variant="outline" disabled={(pathPage+1)*50>=rows.length} onClick={()=>setPathPage(page=>page+1)}>Next paths</Button>
      </div>
      {(manifest.sources?.length??0)>0&&<div className="space-y-2 border rounded p-2">
        <h4 className="text-sm font-medium">Committed source search</h4>
        <p className="text-xs text-muted-foreground">{manifest.sources?.length} imported text blobs. Search covers only these blobs, not every tracked file.</p>
        <form className="flex gap-2" onSubmit={event=>{event.preventDefault();try{setSourceMode('lexical');setSourceStatus('');setSourceHits(searchRepositorySources(manifest,sourceQuery));setSourcePage(0);setSourceSelected([]);setError('')}catch(error){setError(error instanceof Error?error.message:'Source search failed')}}}>
          <input aria-label="Search committed source" className="min-w-0 flex-1 border rounded bg-background p-2 text-sm" value={sourceQuery} disabled={busy||semanticBusy} onChange={event=>{setSourceQuery(event.target.value);setSourceHits([]);setSourceSelected([]);setSourcePage(0);setSourceStatus('')}}/>
          <Button size="sm" type="submit" disabled={busy||semanticBusy||!sourceQuery.trim()}>Search source</Button>
          <Button size="sm" type="button" variant="outline" disabled={busy||semanticBusy||!sourceQuery.trim()} onClick={()=>void searchSemantic()}>Semantic source search</Button>
          {semanticBusy&&<Button size="sm" type="button" variant="outline" onClick={()=>semanticAbort.current?.abort()}>Cancel search</Button>}
        </form>
        <p className="text-xs text-muted-foreground">Semantic search scores every nonempty imported source line, using the existing ready local embedding model in sequential batches. Cancellation stops new requests; an in-flight request may finish.</p>
        {sourceStatus&&<p role="status" className="text-xs">{sourceStatus}</p>}
        <p className="text-xs">{sourceHits.length} {sourceMode==='semantic'?'ranked':'matching'} lines · {sourceSelected.length} selected</p>
        <ul className="space-y-2">{sourceHits.slice(sourcePage*50,(sourcePage+1)*50).map(hit=><li key={JSON.stringify([hit.path,hit.line])} className="text-xs break-all">
          <label className="flex items-start gap-2"><input type="checkbox" checked={sourceSelected.some(s=>s.path===hit.path&&s.line===hit.line)} disabled={busy} onChange={event=>setSourceSelected(old=>event.target.checked?[...old,{path:hit.path,line:hit.line,oid:hit.oid}]:old.filter(s=>s.path!==hit.path||s.line!==hit.line))}/><span><strong>{hit.path}:{hit.line}</strong>{sourceMode==='semantic'&&<span> · similarity {hit.score.toFixed(3)}</span>}<span className="block whitespace-pre-wrap">{hit.text}</span></span></label>
        </li>)}</ul>
        <div className="flex items-center gap-2 text-xs">
          <Button size="sm" type="button" variant="outline" disabled={sourcePage===0} onClick={()=>setSourcePage(page=>page-1)}>Previous matches</Button>
          <span>{sourceHits.length?sourcePage*50+1:0}–{Math.min(sourceHits.length,(sourcePage+1)*50)} / {sourceHits.length}</span>
          <Button size="sm" type="button" variant="outline" disabled={(sourcePage+1)*50>=sourceHits.length} onClick={()=>setSourcePage(page=>page+1)}>Next matches</Button>
        </div>
        {sourceSelected.length>0&&<>
          <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded border p-2 text-xs">{compileSourceContext(snapshot,sourceSelected)}</pre>
          <Button size="sm" type="button" disabled={busy||copying} onClick={async()=>{setCopying(true);setError('');try{await onCopySource(sourceSelected)}catch{setError('Copy failed or memory changed. Reload and retry.')}finally{setCopying(false)}}}>Copy source context</Button>
        </>}
      </div>}
      <RepositoryGraphPanel snapshot={snapshot} busy={busy||semanticBusy||importing||copying} onChange={onChange} onCopySource={onCopySource} />
      {preview&&<>
        <p className="text-xs">{preview.includedEntries} included · {preview.omittedEntries} omitted by budget</p>
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded border p-2 text-xs">{preview.text}</pre>
        <Button size="sm" type="button" disabled={busy||copying} onClick={async()=>{setCopying(true);setError('');try{await onCopy(selected)}catch{setError('Copy failed or memory changed. Reload and retry.')}finally{setCopying(false)}}}>Copy repository context</Button>
      </>}
      <Button size="sm" type="button" variant="outline" disabled={busy||copying} onClick={()=>{if(window.confirm('Clear repository evidence?'))onChange({type:'clear-repository'})}}>Clear repository evidence</Button>
    </>}
  </section>
}
