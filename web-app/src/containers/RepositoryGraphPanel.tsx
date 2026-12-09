import { useEffect, useMemo, useRef, useState } from 'react'
import { invoke } from '@tauri-apps/api/core'
import { Button } from '@/components/ui/button'
import { getServiceHub } from '@/hooks/useServiceHub'
import { readProjectMemory, validateRepositoryGraph, verifySourceBlobs, type MemoryAction, type MemorySnapshot, type RepositoryGraph, type SourceFacts } from '@/lib/jarvis/project-memory.mjs'
import { buildProjectGraph, searchGraphSymbols, repositoryDependencies } from '@/lib/jarvis/repository-graph.mjs'
import type { SourceSelection } from '@/lib/jarvis/repository-source.mjs'

export default function RepositoryGraphPanel({snapshot,busy,onChange,onCopySource}:{snapshot:MemorySnapshot;busy:boolean;onChange:(action:MemoryAction)=>void;onCopySource:(selections:SourceSelection[])=>Promise<void>}){
  const manifest=snapshot.repositoryEvidence
  const stored=snapshot.repositoryGraph
  const [building,setBuilding]=useState(false)
  const [message,setMessage]=useState('')
  const [error,setError]=useState('')
  const [query,setQuery]=useState('')
  const [page,setPage]=useState(0)
  const [dependencyPage,setDependencyPage]=useState(0)
  const controller=useRef<AbortController|null>(null)
  const mounted=useRef(false)
  useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;controller.current?.abort()}},[])
  const graph=useMemo(()=>stored?buildProjectGraph(snapshot):null,[snapshot,stored])
  const matches=useMemo(()=>stored?searchGraphSymbols(snapshot,query):[],[snapshot,stored,query])
  const dependencies=useMemo(()=>stored?repositoryDependencies(snapshot):[],[snapshot,stored])
  if(!manifest?.sources?.length)return null
  async function build(){
    if(!manifest||busy||controller.current)return
    const abort=new AbortController();controller.current=abort
    setBuilding(true);setError('');setMessage('')
    const fresh=async()=>{
      if(abort.signal.aborted)throw Error('Graph build cancelled')
      const hub=getServiceHub(),policies=await hub.chatExec().secureEnvironments()
      if(!policies||Object.prototype.hasOwnProperty.call(policies,snapshot.projectId))throw Error('Project memory unavailable')
      const current=await readProjectMemory(snapshot.projectId)
      if(current.deleted||current.revision!==snapshot.revision)throw Error('Project memory changed. Reload before building.')
      if(abort.signal.aborted)throw Error('Graph build cancelled')
    }
    try{
      await fresh()
      const checked=await verifySourceBlobs(manifest)
      const files:RepositoryGraph['files']=[]
      for(const source of checked.sources??[]){
        await fresh()
        const facts=await invoke<SourceFacts|null>('jarvis_source_facts',{path:source.path,text:source.text})
        if(abort.signal.aborted)throw Error('Graph build cancelled')
        files.push({path:source.path,oid:source.oid,facts})
        if(mounted.current)setMessage(files.length+'/'+(checked.sources?.length??0)+' source files analyzed')
      }
      const result=validateRepositoryGraph(checked,{schema:'jarvis.repository-graph.v1',repository:checked.repository,commit:checked.commit,tree:checked.tree,files})
      await fresh()
      if(mounted.current)onChange({type:'save-repository-graph',graph:result})
    }catch(error){if(mounted.current){setError(error instanceof Error?error.message:'Native graph build did not complete');setMessage('')}}
    finally{controller.current=null;if(mounted.current)setBuilding(false)}
  }
  const parsed=stored?.files.filter(file=>file.facts)??[]
  const unsupported=(stored?.files.length??0)-parsed.length
  const recovered=parsed.filter(file=>file.facts?.syntax_errors).length
  return <section className="space-y-2 border rounded p-3" aria-label="Repository knowledge graph">
    <h4 className="text-sm font-medium">Repository knowledge graph</h4>
    <p className="text-xs text-muted-foreground">Uses the existing native syntax parser on imported committed text only. Identifier occurrences are same-name candidates. Static imports preserve source declarations and tracked-path evidence; module candidates are not compiler-resolved dependencies. Unsupported files and syntax recovery are reported.</p>
    <div className="flex flex-wrap gap-2"><Button size="sm" type="button" disabled={busy||building} onClick={()=>void build()}>{stored?'Rebuild code graph':'Build code graph'}</Button>{building&&<Button size="sm" type="button" variant="outline" onClick={()=>controller.current?.abort()}>Cancel graph build</Button>}</div>
    {message&&<p role="status" className="text-xs">{message}</p>}
    {error&&<p role="alert" className="text-sm">{error}</p>}
    {stored&&graph&&<>
      <p className="text-xs">{graph.nodes.length} project graph nodes · {graph.edges.length} edges · {parsed.length}/{stored.files.length} parsed source files · {unsupported} unsupported · {recovered} syntax-recovered</p>
      {dependencies.length>0&&<div className="space-y-2 border rounded p-2">
        <h5 className="text-sm font-medium">Static import evidence · {dependencies.length} declarations</h5>
        <ul className="space-y-2">{dependencies.slice(dependencyPage*50,(dependencyPage+1)*50).map(dep=><li key={JSON.stringify([dep.path,dep.line,dep.kind,dep.text])} className="text-xs break-all">
          <p><strong>{dep.path}:{dep.line}</strong> · {dep.kind} · {dep.status}{dep.syntaxErrors?' · syntax-recovered':''}</p>
          <p className="whitespace-pre-wrap">{dep.text}</p>
          {dep.targets.map(target=><p key={target.path}>→ {target.path}</p>)}
          <Button size="sm" type="button" variant="outline" disabled={busy||building} onClick={()=>{void onCopySource(Array.from({length:dep.end_line-dep.line+1},(_,i)=>({path:dep.path,oid:dep.oid,line:dep.line+i}))).catch(()=>setError('Copy failed or memory changed. Reload and retry.'))}}>Copy declaration evidence</Button>
        </li>)}</ul>
        <div className="flex items-center gap-2 text-xs"><Button size="sm" type="button" variant="outline" disabled={dependencyPage===0} onClick={()=>setDependencyPage(p=>p-1)}>Previous declarations</Button><span>{dependencyPage*50+1}–{Math.min(dependencies.length,(dependencyPage+1)*50)} / {dependencies.length}</span><Button size="sm" type="button" variant="outline" disabled={(dependencyPage+1)*50>=dependencies.length} onClick={()=>setDependencyPage(p=>p+1)}>Next declarations</Button></div>
      </div>}
      <input aria-label="Search graph symbols" className="w-full border rounded bg-background p-2 text-sm" value={query} disabled={busy||building} onChange={event=>{setQuery(event.target.value);setPage(0)}}/>
      <p className="text-xs">{matches.length} symbol locations</p>
      <ul className="space-y-2">{matches.slice(page*50,(page+1)*50).map(hit=><li key={JSON.stringify([hit.path,hit.line,hit.name,hit.role,hit.kind])} className="flex flex-wrap items-center gap-2 text-xs break-all">
        <span><strong>{hit.name}</strong> · {hit.role==='definition'?hit.kind:'same-name occurrence'} · {hit.path}:{hit.line}{hit.syntaxErrors?' · syntax-recovered':''}</span>
        <Button size="sm" type="button" variant="outline" disabled={busy||building} onClick={()=>{void onCopySource([hit]).catch(()=>setError('Copy failed or memory changed. Reload and retry.'))}}>Copy evidence</Button>
      </li>)}</ul>
      <div className="flex items-center gap-2 text-xs"><Button size="sm" type="button" variant="outline" disabled={page===0} onClick={()=>setPage(value=>value-1)}>Previous symbols</Button><span>{matches.length?page*50+1:0}–{Math.min(matches.length,(page+1)*50)} / {matches.length}</span><Button size="sm" type="button" variant="outline" disabled={(page+1)*50>=matches.length} onClick={()=>setPage(value=>value+1)}>Next symbols</Button></div>
    </>}
  </section>
}
