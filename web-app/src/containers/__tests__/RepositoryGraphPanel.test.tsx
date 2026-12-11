import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import type { ServiceHub } from '@/services'
import { initializeServiceHubStore } from '@/hooks/useServiceHub'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import RepositoryGraphPanel from '../RepositoryGraphPanel'
const fixture=vi.hoisted(()=>({invoke:vi.fn(),read:vi.fn(),policy:vi.fn()}))
vi.mock('@/lib/utils',()=>({cn:(...parts:unknown[])=>parts.filter(x=>typeof x==='string').join(' ')}))
vi.mock('@tauri-apps/api/core',async importOriginal=>({...await importOriginal<typeof import('@tauri-apps/api/core')>(),invoke:fixture.invoke}))
vi.mock('@/lib/jarvis/project-memory.mjs',async importOriginal=>({...await importOriginal<typeof import('@/lib/jarvis/project-memory.mjs')>(),readProjectMemory:fixture.read}))
it('builds actual imported-source graph through the native boundary and saves explicit facts',async()=>{
 const text='export function recover() {}'
 const oid=createHash('sha1').update('blob '+Buffer.byteLength(text)+'\0').update(text).digest('hex'),path='main.ts'
 const snapshot:MemorySnapshot={projectId:'p1',revision:1,deleted:false,notes:[],links:[],repositoryEvidence:{schema:'jarvis.git-tree.v1',repository:'example/demo',commit:'a'.repeat(40),tree:'b'.repeat(40),totalEntries:1,truncated:false,entries:[{path,oid,mode:'100644',type:'blob'}],sources:[{path,oid,text}],source:'imported-unverified',importedAt:1}}
 const facts={language:'typescript',syntax_errors:false,definitions:[{name:'recover',kind:'function',line:1}],occurrences:[{name:'recover',line:1}]}
 fixture.read.mockResolvedValue(snapshot);fixture.policy.mockResolvedValue({});fixture.invoke.mockResolvedValue(facts)
 initializeServiceHubStore({chatExec:()=>({secureEnvironments:fixture.policy})} as unknown as ServiceHub)
 const onChange=vi.fn()
 render(<RepositoryGraphPanel snapshot={snapshot} busy={false} onChange={onChange} onCopySource={vi.fn()}/>)
 expect(fixture.invoke).not.toHaveBeenCalled()
 fireEvent.click(screen.getByRole('button',{name:'Build code graph'}))
 expect(await screen.findByRole('status')).toHaveTextContent('1/1 source files analyzed')
 await waitFor(()=>expect(onChange).toHaveBeenCalledTimes(1))
 expect(screen.getByRole('button',{name:'Build code graph'})).toBeEnabled()
 expect(fixture.invoke).toHaveBeenCalledWith('jarvis_source_facts',{path,text})
 expect(onChange).toHaveBeenCalledWith({type:'save-repository-graph',graph:{schema:'jarvis.repository-graph.v1',repository:'example/demo',commit:'a'.repeat(40),tree:'b'.repeat(40),files:[{path,oid,facts}]}})
})
