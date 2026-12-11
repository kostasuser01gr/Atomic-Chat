export type ResearchHit = {
  provider: string; id: string; url: string; description: string; category: string
  revision: string; license: string
}
export type ResearchReport = {
  checkedAt: string
  batches: { provider: string; hits: ResearchHit[]; incomplete: boolean; error: string | null }[]
}
export const PUBLIC_RESEARCH_QUERY_LIMIT: number
export function discoverPublicSources(query: string, options?: { signal?: AbortSignal; transport?: typeof fetch }): Promise<ResearchReport>
