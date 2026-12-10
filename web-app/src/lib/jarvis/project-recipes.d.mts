export const PROJECT_RECIPES: readonly Readonly<{ id: string; title: string }>[]
export function createProjectRecipe(id: string): { type: 'canvas-create'; title: string; format: 'markdown'; body: string }
