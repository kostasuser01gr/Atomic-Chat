import { test } from 'node:test'
import assert from 'node:assert/strict'
import { PROJECT_RECIPES, createProjectRecipe } from './project-recipes.mjs'
import { change, empty } from './project-memory.mjs'

test('each declarative recipe creates an ordinary isolated Canvas without mutating its input', () => {
  assert.equal(new Set(PROJECT_RECIPES.map(recipe => recipe.id)).size, PROJECT_RECIPES.length)
  const base = empty('recipes-project')
  for (const recipe of PROJECT_RECIPES) {
    const action = createProjectRecipe(recipe.id)
    assert.deepEqual(Object.keys(action), ['type', 'title', 'format', 'body'])
    const next = change(base, 0, action, 10, 'first-document')
    assert.equal(next.canvas[0].title, recipe.title)
    assert.equal(next.canvas[0].versions[0].body, action.body)
    assert.equal(base.canvas, undefined)
  }
  assert.throws(() => createProjectRecipe('constructor'), /Unknown project recipe/)
  assert.throws(() => createProjectRecipe(undefined), /Unknown project recipe/)
})
