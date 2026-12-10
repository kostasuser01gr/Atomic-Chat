const templates = Object.freeze([
  Object.freeze({ id: 'implementation-review', title: 'Implementation review', body: '## Objective\n\n## Scope and exclusions\n\n## Observable acceptance checks\n\n## Evidence collected\n\n## Risks and rollback\n\n## Decision and next step' }),
  Object.freeze({ id: 'source-evaluation', title: 'Source evaluation', body: '## Question\n\n## Selected references\n\n## What each reference supports\n\n## Contradictions or missing evidence\n\n## Decision and next step' }),
  Object.freeze({ id: 'project-handoff', title: 'Project handoff', body: '## Current objective\n\n## Verified state\n\n## Pending work and blockers\n\n## First action to resume\n\n## Acceptance evidence' }),
])

export const PROJECT_RECIPES = Object.freeze(templates.map(({ id, title }) => Object.freeze({ id, title })))

export function createProjectRecipe(id) {
  const match = templates.find(recipe => recipe.id === id)
  if (!match) throw new RangeError('Unknown project recipe')
  return { type: 'canvas-create', title: match.title, format: 'markdown', body: match.body }
}
