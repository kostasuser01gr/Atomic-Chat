import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import ProjectCheckpointPanel from '../ProjectCheckpointPanel'
vi.mock('@/lib/utils',()=>({cn:(...parts:unknown[])=>parts.filter(x=>typeof x==='string').join(' ')}))
it('renders recovered state without upgrading user-reported evidence to verified',()=>{
  const checkpoint={goal:'Synthetic goal',completed:'Tests',blockers:'',next:'Integration',repository:'example/demo',commit:'a'.repeat(40),evidence:'CI 42',status:'active' as const,source:'manual' as const,updatedAt:100}
  render(<ProjectCheckpointPanel checkpoint={checkpoint} busy={false} onChange={vi.fn()}/>)
  expect(screen.getByText('Saved status: active · user-reported')).toBeInTheDocument()
  expect(screen.getByText('Synthetic goal')).toBeInTheDocument()
  expect(screen.getByText('Integration')).toBeInTheDocument()
})
it('submits explicit checkpoint data without triggering execution',()=>{
  const onChange=vi.fn()
  render(<ProjectCheckpointPanel busy={false} onChange={onChange}/>)
  fireEvent.click(screen.getByRole('button',{name:'Create checkpoint'}))
  fireEvent.change(screen.getByRole('textbox',{name:'Goal'}),{target:{value:'Fixture'}})
  fireEvent.change(screen.getByRole('textbox',{name:'Next action'}),{target:{value:'Run tests'}})
  fireEvent.click(screen.getByRole('button',{name:'Save checkpoint'}))
  expect(onChange).toHaveBeenCalledWith({type:'save-checkpoint',checkpoint:{goal:'Fixture',completed:'',blockers:'',next:'Run tests',repository:'',commit:'',evidence:'',status:'active'}})
})
