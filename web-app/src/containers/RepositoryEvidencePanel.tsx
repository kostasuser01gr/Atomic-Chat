import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { verifySourceBlobs, searchRepositorySources, compileSourceContext, type SourceHit, type SourceSelection } from '@/lib/jarvis/repository-source.mjs'
import { compileRepositoryContext, validateRepoEvidence, type MemoryAction, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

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
  const manifest=snapshot.repositoryEvidence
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
        <form className="flex gap-2" onSubmit={event=>{event.preventDefault();try{setSourceHits(searchRepositorySources(manifest,sourceQuery));setSourcePage(0);setSourceSelected([]);setError('')}catch(error){setError(error instanceof Error?error.message:'Source search failed')}}}>
          <input aria-label="Search committed source" className="min-w-0 flex-1 border rounded bg-background p-2 text-sm" value={sourceQuery} disabled={busy} onChange={event=>{setSourceQuery(event.target.value);setSourceHits([]);setSourceSelected([]);setSourcePage(0)}}/>
          <Button size="sm" type="submit" disabled={busy||!sourceQuery.trim()}>Search source</Button>
        </form>
        <p className="text-xs">{sourceHits.length} matching lines · {sourceSelected.length} selected</p>
        <ul className="space-y-2">{sourceHits.slice(sourcePage*50,(sourcePage+1)*50).map(hit=><li key={JSON.stringify([hit.path,hit.line])} className="text-xs break-all">
          <label className="flex items-start gap-2"><input type="checkbox" checked={sourceSelected.some(s=>s.path===hit.path&&s.line===hit.line)} disabled={busy} onChange={event=>setSourceSelected(old=>event.target.checked?[...old,{path:hit.path,line:hit.line,oid:hit.oid}]:old.filter(s=>s.path!==hit.path||s.line!==hit.line))}/><span><strong>{hit.path}:{hit.line}</strong><span className="block whitespace-pre-wrap">{hit.text}</span></span></label>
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
      {preview&&<>
        <p className="text-xs">{preview.includedEntries} included · {preview.omittedEntries} omitted by budget</p>
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded border p-2 text-xs">{preview.text}</pre>
        <Button size="sm" type="button" disabled={busy||copying} onClick={async()=>{setCopying(true);setError('');try{await onCopy(selected)}catch{setError('Copy failed or memory changed. Reload and retry.')}finally{setCopying(false)}}}>Copy repository context</Button>
      </>}
      <Button size="sm" type="button" variant="outline" disabled={busy||copying} onClick={()=>{if(window.confirm('Clear repository evidence?'))onChange({type:'clear-repository'})}}>Clear repository evidence</Button>
    </>}
  </section>
}
