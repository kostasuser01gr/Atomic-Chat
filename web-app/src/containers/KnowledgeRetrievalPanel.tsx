import { canRecoverSearch } from '@/lib/jarvis/adaptive-project.mjs'
import { useEffect, useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { getServiceHub } from '@/hooks/useServiceHub'
import { getBaselineEmbeddingCatalog } from '@/services/embedding-catalog-registry'
import { readProjectMemory, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import { admitEmbeddingUsage, estimateEmbeddingPayload } from '@/lib/jarvis/resource-admission.mjs'
import { rankNotes, graphExpand, previewSearchRecovery, semanticMemorySearch, readyEmbedding, sameEmbedding, acquireEmbeddingLease, type RankedNote, type SearchRecoveryPreview } from '@/lib/jarvis/knowledge-retrieval.mjs'

async function freshOrdinary(snapshot: MemorySnapshot) {
  const policies = await getServiceHub().chatExec().secureEnvironments()
  if (!policies || Object.prototype.hasOwnProperty.call(policies, snapshot.projectId)) throw Error('Memory unavailable for this project.')
  const current = await readProjectMemory(snapshot.projectId)
  if (current.deleted || current.revision !== snapshot.revision) throw Error('Memory changed. Reload the project before searching.')
  return current
}

export default function KnowledgeRetrievalPanel({ snapshot, disabled, onSelect }: {
  snapshot: MemorySnapshot; disabled: boolean; onSelect: (ids: string[]) => void
}) {
  const [query, setQuery] = useState('')
  const [recoveryPreview,setRecoveryPreview]=useState<SearchRecoveryPreview|null>(null)
  const [results, setResults] = useState<RankedNote[]>([])
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const mounted = useRef(false)
  const lock = useRef(false)
  const abort = useRef<AbortController|null>(null)
  const [page,setPage]=useState(0)
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; abort.current?.abort() } }, [])

  async function search(semantic: boolean) {
    if (lock.current || disabled) return
    lock.current = true; const controller=new AbortController();abort.current=controller;setBusy(true); setStatus(''); setResults([]);setRecoveryPreview(null);setPage(0)
    try {
      const current = await freshOrdinary(snapshot)
      const ranked = rankNotes(current, query)
      let rows = graphExpand(current, ranked)
      let message = 'Lexical + one-hop graph search · no model used.'
      if (semantic && current.notes.length) {
        const service = getServiceHub().embedding()
        const release = service.isSupported() ? acquireEmbeddingLease() : null
        if (!release) {
          if (!canRecoverSearch(current, controller.signal)) throw Error('Local embeddings unavailable or busy. Automatic recovery is off.')
          message = 'Local embeddings unavailable or busy. Showing lexical + graph results.'
        } else {
          try {
            const catalog = getBaselineEmbeddingCatalog().models
            const ready = readyEmbedding(await service.getStatus(), catalog)
            if (!ready) throw Error('No eligible ready model')
            const hybrid = await semanticMemorySearch(current,query,ready,async request=>{
              const admission = admitEmbeddingUsage(await getServiceHub().hardware().getSystemUsage(),estimateEmbeddingPayload(request,ready.dims))
              if (!admission.allowed) throw Error('Resource admission: ' + admission.reason)
              await freshOrdinary(snapshot)
              if (!sameEmbedding(ready, readyEmbedding(await service.getStatus(), catalog))) throw Error('Embedding generation changed before execution')
              if (!mounted.current||controller.signal.aborted)throw Error('Memory search cancelled')
              const reply = await service.embed(request)
              if (!sameEmbedding(ready, readyEmbedding(await service.getStatus(),catalog))) throw Error('Embedding generation changed')
              return reply
            },{signal:controller.signal,onProgress:progress=>{if(mounted.current)setStatus(progress.embeddedNotes+'/'+progress.eligibleNotes+' notes embedded')}})
            rows = hybrid.results
            message = 'Hybrid local search · ' + hybrid.embeddedNotes + '/' + hybrid.eligibleNotes + ' notes embedded · ' + ready.modelId
          } catch (error) {
            const reason = controller.signal.aborted?'Memory semantic search cancelled.':error instanceof Error && error.message.startsWith('Resource admission: ') ? error.message : 'Local embedding search did not complete.'
            if (!canRecoverSearch(current, controller.signal)) throw Error(reason)
            message = reason + ' Showing lexical + graph results.'
          } finally { release() }
        }
      }
      await freshOrdinary(snapshot)
      if (mounted.current) { setResults(rows); setStatus(message) }
    } catch (error) {
      if (mounted.current) setStatus(error instanceof Error ? error.message : 'Search failed.')
    } finally { lock.current = false; abort.current=null; if (mounted.current) setBusy(false) }
  }

  async function previewRecovery(){
    if(lock.current||disabled||!query.trim())return
    const controller=new AbortController()
    lock.current=true;abort.current=controller;setBusy(true);setStatus('');setResults([]);setRecoveryPreview(null)
    try{
      const current=await freshOrdinary(snapshot)
      const result=previewSearchRecovery(current,query,controller.signal)
      await freshOrdinary(snapshot)
      controller.signal.throwIfAborted()
      if(mounted.current)setRecoveryPreview(result)
    }catch(error){if(mounted.current)setStatus(controller.signal.aborted?'Recovery preview cancelled.':error instanceof Error?error.message:'Recovery preview could not be completed.')}
    finally{lock.current=false;abort.current=null;if(mounted.current)setBusy(false)}
  }

  async function selectResults() {
    try {
      await freshOrdinary(snapshot)
      if (mounted.current) onSelect(results.map(row => row.id))
    } catch { if (mounted.current) { setResults([]); setStatus('Memory changed or is unavailable. Reload the project.') } }
  }

  return <section className="space-y-2 border rounded-md p-3" aria-label="Knowledge retrieval">
    <h3 className="text-sm font-medium">Knowledge retrieval</h3>
    <p className="text-xs text-muted-foreground">Search your curated notes and their direct links. Optional local embeddings use a ready catalog model only (all notes in sequential batches; declared model files up to 8 GB). A fresh host usage check uses actual available memory, OS pressure when reported, and the request payload estimate. No model is explicitly started by this feature.</p>
    <form className="flex flex-wrap gap-2" onSubmit={event => {event.preventDefault();void search(false)}}>
      <input className="min-w-0 flex-1 rounded-md border bg-background p-2 text-sm" aria-label="Search memory" value={query} disabled={disabled || busy} onChange={event => {setQuery(event.target.value);setResults([]);setStatus('');setRecoveryPreview(null)}} />
      <Button size="sm" type="submit" disabled={disabled || busy || !query.trim()}>Search</Button>
      <Button size="sm" type="button" variant="outline" disabled={disabled || busy || !query.trim()} onClick={()=>void search(true)}>Local semantic search</Button>
      <Button size="sm" type="button" variant="outline" disabled={disabled || busy || !query.trim()} onClick={()=>void previewRecovery()}>Preview recovery on this search</Button>
      {busy&&<Button size="sm" type="button" variant="outline" onClick={()=>abort.current?.abort()}>Cancel search</Button>}
    </form>
    {busy && <p role="status" className="text-xs">Searching…</p>}
    {status && <p role="status" className="text-xs text-muted-foreground">{status}</p>}
    {recoveryPreview&&<div aria-label="Simulated search recovery" className="space-y-1 rounded border p-2 text-sm">
      <p className="font-medium">Simulated semantic search failure</p>
      <p>Recovery off: stops without results.</p>
      <p>Recovery on: {recoveryPreview.with.matches} local keyword or linked-note matches.</p>
      <p className="text-xs text-muted-foreground">Current policy: {recoveryPreview.current==='off'?'off':'local keyword recovery'}. No model was called and nothing was changed.</p>
    </div>}
    {results.length > 0 && <>
      <ol className="space-y-2">{results.slice(page*50,(page+1)*50).map(row => <li key={row.id} className="rounded border p-2 text-sm break-words">
        <p className="font-medium">{snapshot.notes.find(note=>note.id===row.id)?.title}</p>
        <p className="text-xs text-muted-foreground">Lexical: {row.lexical.toFixed(2)} · Semantic: {row.semantic?.toFixed(2) ?? 'not measured'}</p>
        {row.via.map(link=><p key={JSON.stringify(link)} className="text-xs">{snapshot.notes.find(note=>note.id===link.from)?.title} → {link.relation} → {snapshot.notes.find(note=>note.id===link.to)?.title}</p>)}
      </li>)}</ol>
      <div className="flex items-center gap-2 text-xs"><Button size="sm" variant="outline" disabled={page===0} onClick={()=>setPage(p=>p-1)}>Previous results</Button><span>{page*50+1}–{Math.min(results.length,(page+1)*50)} / {results.length}</span><Button size="sm" variant="outline" disabled={(page+1)*50>=results.length} onClick={()=>setPage(p=>p+1)}>Next results</Button></div>
      <Button size="sm" variant="outline" disabled={disabled || busy} onClick={()=>void selectResults()}>Select ranked context</Button>
    </>}
  </section>
}
