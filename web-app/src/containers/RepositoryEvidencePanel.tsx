import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { compileRepositoryContext, validateRepoEvidence, type MemoryAction, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

export default function RepositoryEvidencePanel({ snapshot, busy, onChange, onCopy }: {
  snapshot: MemorySnapshot; busy: boolean; onChange: (action: MemoryAction)=>void; onCopy: (paths:string[])=>Promise<void>
}) {
  const [raw,setRaw]=useState('')
  const [query,setQuery]=useState('')
  const [selected,setSelected]=useState<string[]>([])
  const [error,setError]=useState('')
  const [copying,setCopying]=useState(false)
  const manifest=snapshot.repositoryEvidence
  const rows=manifest?.entries.filter(entry=>entry.path.toLowerCase().includes(query.toLowerCase()))??[]
  const preview=manifest&&selected.length?compileRepositoryContext(snapshot,selected):null
  function importManifest() {
    try {
      if(raw.length>65536)throw Error('Manifest exceeds 64 Ki characters')
      const parsed=validateRepoEvidence(JSON.parse(raw))
      if(manifest&&!window.confirm('Replace existing repository evidence?'))return
      setError('');onChange({type:'import-repository',manifest:parsed})
    }catch(error){setError(error instanceof Error?error.message:'Invalid manifest')}
  }
  return <section className="space-y-2 border rounded-md p-3" aria-label="Repository provenance">
    <h3 className="text-sm font-medium">Repository evidence</h3>
    <p className="text-xs text-muted-foreground">Import a Git tree manifest exported from a full commit SHA. Paths and object IDs only; no source content. Imported provenance is not independently verified here. Review filenames before importing or sharing.</p>
    <textarea aria-label="Git manifest JSON" value={raw} maxLength={65536} rows={3} disabled={busy} onChange={event=>setRaw(event.target.value)} className="block w-full border rounded bg-background p-2 text-sm"/>
    <Button size="sm" type="button" disabled={busy||!raw.trim()} onClick={importManifest}>Import Git manifest</Button>
    {error&&<p role="alert" className="text-sm">{error}</p>}
    {manifest&&<>
      <p className="text-sm font-medium break-all">{manifest.repository} · {manifest.commit}</p>
      <p className="text-xs text-muted-foreground">Imported, unverified · {manifest.entries.length}/{manifest.totalEntries} tracked entries{manifest.truncated?' · truncated':''}</p>
      <input aria-label="Filter repository paths" value={query} maxLength={200} disabled={busy} onChange={event=>setQuery(event.target.value)} className="w-full border rounded bg-background p-2 text-sm"/>
      <ul className="max-h-60 overflow-auto space-y-1">{rows.map(entry=><li key={entry.path} className="text-xs break-all">
        <label className="flex items-start gap-2"><input type="checkbox" checked={selected.includes(entry.path)} disabled={busy} onChange={event=>setSelected(old=>event.target.checked?[...old,entry.path]:old.filter(path=>path!==entry.path))}/>{entry.path} · {entry.oid}</label>
      </li>)}</ul>
      {preview&&<>
        <p className="text-xs">{preview.includedEntries} included · {preview.omittedEntries} omitted by budget</p>
        <pre className="max-h-60 overflow-auto whitespace-pre-wrap break-all rounded border p-2 text-xs">{preview.text}</pre>
        <Button size="sm" type="button" disabled={busy||copying} onClick={async()=>{setCopying(true);setError('');try{await onCopy(selected)}catch{setError('Copy failed or memory changed. Reload and retry.')}finally{setCopying(false)}}}>Copy repository context</Button>
      </>}
      <Button size="sm" type="button" variant="outline" disabled={busy||copying} onClick={()=>{if(window.confirm('Clear repository evidence?'))onChange({type:'clear-repository'})}}>Clear repository evidence</Button>
    </>}
  </section>
}
