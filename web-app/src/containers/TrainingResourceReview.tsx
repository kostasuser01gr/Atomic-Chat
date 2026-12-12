import { useState } from 'react'
import { checkTrainingResources, dimensions, type BudgetInput, type Resource } from '@/lib/training-resources'

const empty: BudgetInput = {
  VRAM: { available: '', required: '' },
  RAM: { available: '', required: '' },
  Disk: { available: '', required: '' },
}

export default function TrainingResourceReview() {
  const [values, setValues] = useState(empty)
  const [checked, setChecked] = useState(false)
  const change = (resource: Resource, key: 'available' | 'required', value: string) => {
    setValues((old) => ({ ...old, [resource]: { ...old[resource], [key]: value } }))
    setChecked(false)
  }
  let error = ''
  let results: ReturnType<typeof checkTrainingResources> = []
  if (checked) {
    try { results = checkTrainingResources(values) }
    catch (err) { error = err instanceof Error ? err.message : 'Invalid input.' }
  }

  return (
    <details className="rounded-xl border bg-card p-4">
      <summary className="cursor-pointer font-medium">GGUF training resource check</summary>
      <p className="my-2 text-sm text-muted-foreground">
        Enter measured free resources and documented peak requirements for the
        exact model, training backend, and offload plan. Include datasets,
        temporary data and checkpoints in the disk requirement. Unknown values
        can be left blank. This does not verify compatibility or start training.
      </p>
      <form className="space-y-3" onSubmit={(event) => {
        event.preventDefault()
        setChecked(true)
      }}>
        {dimensions.map((resource) => (
          <fieldset key={resource} className="grid gap-2 sm:grid-cols-2">
            <legend className="text-sm font-medium">{resource}</legend>
            {(['available', 'required'] as const).map((key) => (
              <label className="block min-w-0 text-sm" key={key}>
                {resource} {key === 'available' ? 'available' : 'required peak'} (MiB)
                <input className="mt-1 block w-full rounded border bg-background p-2"
                  type="text" inputMode="numeric" maxLength={9}
                  value={values[resource][key]}
                  onChange={(event) => change(resource, key, event.target.value)} />
              </label>
            ))}
          </fieldset>
        ))}
        <button className="rounded border px-3 py-1 text-sm" type="submit">Compare budgets</button>
      </form>
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
      {results.length > 0 && (
        <ul aria-live="polite" className="mt-3 space-y-1 text-sm">
          {results.map(({ resource, status, differenceMiB }) => (
            <li key={resource}>{resource}: {status === 'unknown'
              ? 'insufficient information'
              : status === 'shortfall' ? 'short by ' + Math.abs(differenceMiB!) + ' MiB'
              : differenceMiB + ' MiB remaining against the supplied budget'}</li>
          ))}
        </ul>
      )}
    </details>
  )
}
