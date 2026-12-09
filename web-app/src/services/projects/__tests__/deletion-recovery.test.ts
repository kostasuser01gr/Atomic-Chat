import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DefaultProjectsService } from '../default'
import { localStorageKey } from '@/constants/localStorage'

const fixture = vi.hoisted(() => ({ purge: vi.fn() }))
vi.mock('@/lib/jarvis/project-memory.mjs', () => ({ purgeProjectMemory: fixture.purge }))
const key=localStorageKey.threadManagement
const original={state:{folders:[{id:'a',name:'A',updated_at:1},{id:'b',name:'B',updated_at:2}]},version:0}
const read=()=>JSON.parse(localStorage.getItem(key)!)
describe('DefaultProjectsService deletion recovery',()=>{
  beforeEach(()=>{
    vi.restoreAllMocks()
    fixture.purge.mockReset().mockResolvedValue(undefined)
    localStorage.setItem(key,JSON.stringify(original))
    vi.stubGlobal('indexedDB',{})
  })
  it('does not purge memory if folder persistence fails',async()=>{
    const set=vi.spyOn(Storage.prototype,'setItem').mockImplementation(()=>{throw Error('quota')})
    try{
      await expect(new DefaultProjectsService().deleteProject('a')).rejects.toThrow('quota')
      expect(fixture.purge).not.toHaveBeenCalled()
      expect(read().state.folders).toEqual(original.state.folders)
    }finally{set.mockRestore();vi.unstubAllGlobals()}
  })
  it('retains journal after purge failure and recovers in a new service',async()=>{
    try{
      fixture.purge.mockRejectedValueOnce(Error('unavailable'))
      await expect(new DefaultProjectsService().deleteProject('a')).rejects.toThrow('cleanup remains pending')
      expect(read().state.folders.map((f:{id:string})=>f.id)).toEqual(['b'])
      expect(read().state.pendingMemoryPurges).toEqual(['a'])
      const folders=await new DefaultProjectsService().getProjects()
      expect(folders.map(f=>f.id)).toEqual(['b'])
      expect(fixture.purge.mock.calls).toEqual([['a'],['a']])
      expect(read().state.pendingMemoryPurges).toEqual([])
    }finally{vi.unstubAllGlobals()}
  })
  it('does not treat invalid storage as an empty project list',async()=>{
    try{
      localStorage.setItem(key,'{broken')
      await expect(new DefaultProjectsService().getProjects()).rejects.toThrow()
      await expect(new DefaultProjectsService().deleteProject('a')).rejects.toThrow()
      expect(fixture.purge).not.toHaveBeenCalled()
    }finally{vi.unstubAllGlobals()}
  })
})
