import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { createProjectRecipe, PROJECT_RECIPES } from '@/lib/jarvis/project-recipes.mjs'
import type { MemoryAction } from '@/lib/jarvis/project-memory.mjs'

export default function ProjectRecipePanel({ busy, onChange }: {
  busy: boolean; onChange: (action: MemoryAction) => Promise<boolean>
}) {
  const [selected, setSelected] = useState('')
  const [reviewed, setReviewed] = useState('')
  const [status, setStatus] = useState('')
  const draft = reviewed && reviewed === selected ? createProjectRecipe(reviewed) : null

  return <section aria-label="Project recipes" className="space-y-2 rounded-md border p-3">
    <h3 className="text-sm font-medium">Project recipes</h3>
    <p className="text-xs">Start from a local template. Recipes create editable text, not automated actions.</p>
    <label className="block text-sm">
      Recipe
      <select className="ml-2 rounded border bg-background p-1" value={selected} disabled={busy} onChange={event => {
        setSelected(event.target.value)
        setReviewed('')
        setStatus('')
      }}>
        <option value="">Choose a recipe</option>
        {PROJECT_RECIPES.map(recipe => <option key={recipe.id} value={recipe.id}>{recipe.title}</option>)}
      </select>
    </label>
    <Button size="sm" type="button" variant="outline" disabled={busy || !selected}
      onClick={() => { setReviewed(selected); setStatus('') }}>Preview recipe</Button>
    {draft && <div className="space-y-2">
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words text-xs">{draft.body}</pre>
      <Button size="sm" type="button" disabled={busy} onClick={async () => {
        if (await onChange(draft)) { setReviewed(''); setSelected(''); setStatus('Recipe saved as a new Canvas.') }
        else setStatus('Recipe was not saved. Check project memory before retrying.')
      }}>Save recipe as Canvas</Button>
    </div>}
    {status && <p role="status" className="text-xs">{status}</p>}
  </section>
}
