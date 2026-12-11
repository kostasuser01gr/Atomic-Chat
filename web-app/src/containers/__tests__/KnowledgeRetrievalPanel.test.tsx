import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ServiceHub } from '@/services'
import { initializeServiceHubStore } from '@/hooks/useServiceHub'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import KnowledgeRetrievalPanel from '../KnowledgeRetrievalPanel'
import ProjectEvidencePanel from '../ProjectEvidencePanel'

const fixture = vi.hoisted(() => ({
  read: vi.fn(),
  policies: vi.fn(),
  status: vi.fn(),
  embed: vi.fn(),
  load: vi.fn(),
  usage: vi.fn(),
  messages: vi.fn(),
  supported: vi.fn(),
  model: { id:'fixture-local', engine:'llamacpp-upstream', dims:2, modalities:['text'], files:[{bytes:1000}], prompts:{query:'q: ',document:'d: '} }
}))
vi.mock('@/lib/utils',()=>({cn:(...parts:unknown[])=>parts.filter(x=>typeof x==='string').join(' ')}))
vi.mock('@/lib/jarvis/project-memory.mjs',()=>({readProjectMemory:fixture.read}))
vi.mock('@/services/embedding-catalog-registry',()=>({getBaselineEmbeddingCatalog:()=>({models:[fixture.model]})}))

const snapshot:MemorySnapshot={projectId:'p1',revision:2,deleted:false,
  notes:[
    {id:'a',kind:'decision',title:'Memory design',body:'Local store',source:'manual',createdAt:1,updatedAt:2},
    {id:'b',kind:'goal',title:'Recovery',body:'Restore state',source:'manual',createdAt:1,updatedAt:1}
  ],links:[{from:'a',to:'b',relation:'depends_on'}]}
const ready={state:'ready',enabled:true,model_id:'fixture-local',pid:42,since:10,dims:2,modalities:['text']}
function mount(onSelect=vi.fn()){
  render(<KnowledgeRetrievalPanel snapshot={snapshot} disabled={false} onSelect={onSelect}/>)
  fireEvent.change(screen.getByRole('textbox',{name:'Search memory'}),{target:{value:'memory'}})
  return onSelect
}
beforeEach(()=>{
  vi.resetAllMocks()
  fixture.read.mockResolvedValue(snapshot)
  fixture.policies.mockResolvedValue({})
  fixture.supported.mockReturnValue(true)
  fixture.status.mockResolvedValue(ready)
  fixture.usage.mockResolvedValue({total_memory:16384,used_memory:8000,cpu:15})
  fixture.embed.mockResolvedValue({status:200,body:{data:[{index:0,embedding:[1,0]},{index:1,embedding:[1,0]},{index:2,embedding:[0,1]}]}})
  fixture.messages.mockResolvedValue([])
  initializeServiceHubStore({
    chatExec:()=>({secureEnvironments:fixture.policies}),
    embedding:()=>({isSupported:fixture.supported,getStatus:fixture.status,embed:fixture.embed,load:fixture.load}),
    hardware:()=>({getSystemUsage:fixture.usage}),
    messages:()=>({fetchMessages:fixture.messages})
  } as unknown as ServiceHub)
})
describe('JARVIS knowledge integration',()=>{
  it('searches and selects ranked notes without model calls by default',async()=>{
    const select=mount()
    fireEvent.click(screen.getByRole('button',{name:'Search',exact:true}))
    await screen.findByText('Memory design')
    expect(screen.getByText('Recovery')).toBeInTheDocument()
    expect(fixture.embed).not.toHaveBeenCalled()
    expect(fixture.status).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button',{name:'Select ranked context'}))
    await waitFor(()=>expect(select).toHaveBeenCalledWith(['a','b']))
  })
  it('does not expose results when project policy is secure',async()=>{
    fixture.policies.mockResolvedValue({p1:{}})
    mount()
    fireEvent.click(screen.getByRole('button',{name:'Local semantic search'}))
    expect(await screen.findByText('Memory unavailable for this project.')).toBeInTheDocument()
    expect(screen.queryByText('Memory design')).not.toBeInTheDocument()
    expect(fixture.read).not.toHaveBeenCalled()
    expect(fixture.embed).not.toHaveBeenCalled()
  })
  it('rejects a stale memory revision',async()=>{
    fixture.read.mockResolvedValue({...snapshot,revision:3})
    mount()
    fireEvent.click(screen.getByRole('button',{name:'Search',exact:true}))
    await screen.findByText('Memory changed. Reload the project before searching.')
    expect(screen.queryByText('Memory design')).not.toBeInTheDocument()
  })
  it('falls back under measured memory pressure without starting a model',async()=>{
    fixture.usage.mockResolvedValue({total_memory:16384,used_memory:15000,available_memory:1200,memory_pressure:'critical',cpu:20})
    mount()
    fireEvent.click(screen.getByRole('button',{name:'Local semantic search'}))
    await screen.findByText(/Resource admission: memory_pressure/)
    expect(screen.getByText('Memory design')).toBeInTheDocument()
    expect(fixture.embed).not.toHaveBeenCalled()
    expect(fixture.load).not.toHaveBeenCalled()
  })
  it('makes exactly one explicit bounded local embedding request',async()=>{
    mount()
    fireEvent.click(screen.getByRole('button',{name:'Local semantic search'}))
    expect(await screen.findByText(/Hybrid local search/)).toHaveTextContent('2/2 notes embedded')
    expect(screen.getByText('Memory design')).toBeInTheDocument()
    expect(fixture.embed).toHaveBeenCalledTimes(1)
    expect(fixture.embed).toHaveBeenCalledWith({model:'fixture-local',input:['q: memory','d: Memory design\nLocal store','d: Recovery\nRestore state'],encoding_format:'float'})
    expect(fixture.load).not.toHaveBeenCalled()
  })
  it('checks secure policy before searching saved conversation history',async()=>{
    fixture.policies.mockResolvedValue({p1:{}})
    render(<ProjectEvidencePanel projectId="p1" threads={[{id:'t1',title:'Fixture',metadata:{project:{id:'p1'}}}]}/>)
    fireEvent.change(screen.getByRole('textbox',{name:'Search project conversations'}),{target:{value:'memory'}})
    fireEvent.click(screen.getByRole('button',{name:'Search',exact:true}))
    expect(await screen.findByRole('alert')).toHaveTextContent('Search could not complete')
    expect(screen.queryByText('No matching evidence in the searched scope.')).not.toBeInTheDocument()
    expect(fixture.messages).not.toHaveBeenCalled()
  })
})
