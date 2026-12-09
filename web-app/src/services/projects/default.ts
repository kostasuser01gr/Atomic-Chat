/**
 * Default Projects Service - localStorage implementation
 */

import { ulid } from 'ulidx'
import type { ProjectsService, ThreadFolder } from './types'
import { localStorageKey } from '@/constants/localStorage'
import { purgeProjectMemory } from '@/lib/jarvis/project-memory.mjs'
import { readProjectState, replaceProjectFolders, commitProjectDeletion, recoverProjectDeletion } from '@/lib/jarvis/project-storage.mjs'

export class DefaultProjectsService implements ProjectsService {
  private storageKey = localStorageKey.threadManagement

  private loadFromStorage(): ThreadFolder[] {
    return readProjectState(localStorage, this.storageKey).state.folders
  }

  private saveToStorage(projects: ThreadFolder[]): void {
    replaceProjectFolders(localStorage, this.storageKey, projects)
  }

  private async finishDeletion(id: string): Promise<void> {
    await recoverProjectDeletion(localStorage, this.storageKey, id, async projectId => {
      if (!globalThis.indexedDB) throw new Error('Memory storage is unavailable; cleanup remains pending')
      await purgeProjectMemory(projectId)
    })
  }

  async getProjects(): Promise<ThreadFolder[]> {
    const current = readProjectState(localStorage, this.storageKey)
    for (const id of current.state.pendingMemoryPurges) {
      try {
        await this.finishDeletion(id)
      } catch {
        // The journal remains persisted. Do not retry repeatedly or hide the
        // actual folder list when a prior memory cleanup cannot run.
        console.warn('Project memory deletion cleanup remains pending')
      }
    }
    return this.loadFromStorage()
  }

  async addProject(name: string, assistantId?: string): Promise<ThreadFolder> {
    const newProject: ThreadFolder = {
      id: ulid(),
      name,
      updated_at: Date.now(),
      assistantId,
    }

    const projects = this.loadFromStorage()
    const updatedProjects = [...projects, newProject]
    this.saveToStorage(updatedProjects)

    return newProject
  }

  async updateProject(id: string, name: string, assistantId?: string): Promise<void> {
    const projects = this.loadFromStorage()
    const updatedProjects = projects.map((project) =>
      project.id === id
        ? { ...project, name, updated_at: Date.now(), assistantId }
        : project
    )
    this.saveToStorage(updatedProjects)
  }

  async deleteProject(id: string): Promise<void> {
    if (!commitProjectDeletion(localStorage, this.storageKey, id)) return
    try {
      await this.finishDeletion(id)
    } catch (error) {
      throw new Error('Project deletion was saved; memory cleanup remains pending', { cause: error })
    }
  }

  async getProjectById(id: string): Promise<ThreadFolder | undefined> {
    const projects = this.loadFromStorage()
    return projects.find((project) => project.id === id)
  }

  async setProjects(projects: ThreadFolder[]): Promise<void> {
    this.saveToStorage(projects)
  }
}
