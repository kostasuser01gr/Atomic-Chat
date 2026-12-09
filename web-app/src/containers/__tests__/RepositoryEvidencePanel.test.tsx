import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import type { ServiceHub } from '@/services'
import { initializeServiceHubStore } from '@/hooks/useServiceHub'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import RepositoryEvidencePanel from '../RepositoryEvidencePanel'
const fixture=vi.hoisted(()=>({read:vi.fn(),policy:vi.fn(),status:vi.fn(),usage:vi.fn(),embed:vi.fn(),model:{id:'fixture',engine:'llamacpp-upstream',dims:2,modalities:['text'],files:[{bytes:1000}]}}))
vi.mock('@/lib/utils',()=>({cn:(...parts:unknown[])=>parts.filter(x=>typeof x==='string').join(' ')}))
vi.mock('@/lib/jarvis/project-memory.mjs',async importOriginal=>({...await importOriginal<typeof import('@/lib/jarvis/project-memory.mjs')>(),readProjectMemory:fixture.read}))
vi.mock('@/services/embedding-catalog-registry',()=>({getBaselineEmbeddingCatalog:()=>({models:[fixture.model]})}))
it('uses only explicit local semantic search and renders committed line provenance',async()=>{
 const text='const restore = 1;\nconst snapshot = 2;'
 // Use an actual Git blob digest for the synthetic source.
 const {createHash}=await import('node:crypto')
 const oid=createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex')
 const path='src/fixture.ts'
 const snapshot:MemorySnapshot={projectId:'p1',revision:1,deleted:false,notes:[],links:[],repositoryEvidence:{schema:'jarvis.git-tree.v1',repository:'example/demo',commit:'a'.repeat(40),tree:'b'.repeat(40),totalEntries:1,truncated:false,entries:[{path,oid,mode:'100644',type:'blob'}],sources:[{path,oid,text}],source:'imported-unverified',importedAt:1}}
 fixture.read.mockResolvedValue(snapshot);fixture.policy.mockResolvedValue({});fixture.status.mockResolvedValue({state:'ready',enabled:true,model_id:'fixture',pid:42,since:10,dims:2,modalities:['text']});fixture.usage.mockResolvedValue({total_memory:16384,used_memory:8000,cpu:15})
 fixture.embed.mockResolvedValue({status:200,body:{data:[{index:0,embedding:[1,0]},{index:1,embedding:[0,1]},{index:2,embedding:[1,0]}]}})
 initializeServiceHubStore({chatExec:()=>({secureEnvironments:fixture.policy}),embedding:()=>({isSupported:()=>true,getStatus:fixture.status,embed:fixture.embed}),hardware:()=>({getSystemUsage:fixture.usage})} as unknown as ServiceHub)
 render(<RepositoryEvidencePanel snapshot={snapshot} busy={false} onChange={vi.fn()} onCopy={vi.fn()} onCopySource={vi.fn()}/>)
 fireEvent.change(screen.getByRole('textbox',{name:'Search committed source'}),{target:{value:'recovery'}})
 expect(fixture.embed).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole('button',{name:'Semantic source search'}))
 await waitFor(()=>expect(screen.getByText(/Complete local semantic search/)).toBeInTheDocument())
 expect(fixture.embed).toHaveBeenCalledTimes(1)
 expect(screen.getByText('src/fixture.ts:2')).toBeInTheDocument()
})
