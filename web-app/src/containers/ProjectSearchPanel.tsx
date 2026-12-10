import { useMemo, useState } from 'react'
import { PROJECT_SEARCH_KINDS, searchProject, type SearchKind } from '@/lib/jarvis/project-search.mjs'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

const label={note:'Note',source:'Source idea',task:'Task',canvas:'Canvas',checkpoint:'Checkpoint'}
export default function ProjectSearchPanel({snapshot,busy}:{snapshot:MemorySnapshot;busy:boolean}){
  const [query,setQuery]=useState('')
  const [kind,setKind]=useState<SearchKind|'all'>('all')
  const results=useMemo(()=>searchProject(snapshot,query,kind),[snapshot,query,kind])
  return <section aria-label="Search this project" className="min-w-0 space-y-2 rounded-md border p-3">
    <h3 className="text-sm font-medium">Search this project</h3>
    <p className="text-xs">Search local notes, source ideas, tasks, the latest saved Canvas versions and the checkpoint. No private projects, other chats, networks or model calls.</p>
    <label className="block text-sm">Project search query<input className="block w-full rounded border bg-background p-2"
      maxLength={160} disabled={busy} value={query} onChange={e=>setQuery(e.target.value)}/></label>
    <label className="block text-sm">Result type<select className="rounded border bg-background p-1" value={kind} disabled={busy} onChange={e=>setKind(e.target.value as SearchKind|'all')}>
      <option value="all">All types</option>
      {PROJECT_SEARCH_KINDS.map(k=><option key={k} value={k}>{label[k]}</option>)}
    </select></label>
    {!!query.trim()&&<p role="status" className="text-xs">
      {results.matched===0?'No matches in this project.':`Showing ${results.hits.length} of ${results.matched} matches.`}
      {results.cappedNotes?' Only the most recent 500 notes were searched.':''}
    </p>}
    <ul className="max-h-80 space-y-2 overflow-auto text-sm">
      {results.hits.map(hit=><li key={hit.kind+':'+hit.key} className="min-w-0 break-words rounded border p-2">
        <p><strong>{hit.title}</strong> · {label[hit.kind]}</p>
        <p className="text-xs">{hit.excerpt}</p>
      </li>)}
    </ul>
  </section>
}
