import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ProjectAdaptationPanel from '../ProjectAdaptationPanel'
import type { MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'

vi.mock('@/lib/utils',()=>({cn:(...parts:unknown[])=>parts.filter(x=>typeof x==='string').join(' ')}))
const empty:MemorySnapshot={projectId:'test',revision:0,deleted:false,notes:[],links:[]}
const reviewing:MemorySnapshot={...empty,adaptation:{policy:{learning:'review',searchRecovery:'off',refreshAfterConflict:true},rules:[{id:'one',text:'Write concise answers',state:'pending'}]}}

it('requires explicit configuration and saves learning separately from recovery',()=>{
  const write=vi.fn(async()=>true)
  render(<ProjectAdaptationPanel snapshot={empty} busy={false} onChange={write}/>)
  expect(screen.getByRole('button',{name:'Teach correction'})).toBeDisabled()
  fireEvent.change(screen.getByRole('combobox',{name:'Learning mode'}),{target:{value:'auto'}})
  fireEvent.change(screen.getByRole('combobox',{name:'When local semantic search fails'}),{target:{value:'off'}})
  fireEvent.click(screen.getByRole('checkbox'))
  fireEvent.click(screen.getByRole('button',{name:'Save adaptive settings'}))
  expect(write).toHaveBeenCalledWith({type:'adaptive-settings',policy:{learning:'auto',searchRecovery:'off',refreshAfterConflict:true}})
})

it('shows a pending preference and lets the user explicitly enable it',()=>{
  const write=vi.fn(async()=>true)
  render(<ProjectAdaptationPanel snapshot={reviewing} busy={false} onChange={write}/>)
  expect(screen.getByText('Needs review')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button',{name:'Enable'}))
  expect(write).toHaveBeenCalledWith({type:'adaptive-rule-state',id:'one',status:'active'})
})
