import { fireEvent, render, screen } from '@testing-library/react'
import { page } from '@vitest/browser/context'
import { afterEach, it, vi } from 'vitest'
import ProjectBackupPanel from './ProjectBackupPanel'
import { exportProjectBackup, type MemorySnapshot } from '@/lib/jarvis/project-memory.mjs'
import { expectNoHorizontalOverflow, setFontSize, setTheme, settle } from '@/test/layout'

const memory: MemorySnapshot = { projectId: 'target', revision: 0, deleted: false, notes: [], links: [] }
afterEach(async () => { await page.viewport(1280, 800) })

it.each([
  [1280, '16px', 'light'],
  [1024, '20px', 'dark'],
  [320, '20px', 'light'],
] as const)('fits the backup preview at %spx with %s text in %s mode', async (width, fontSize, theme) => {
  await page.viewport(width, 800)
  setFontSize(fontSize)
  setTheme(theme)
  render(<div style={{ marginLeft: width >= 1024 ? 256 : 0, padding: 16 }}>
    <ProjectBackupPanel projectId="target" snapshot={memory} busy={false} authorize={async () => {}} onRestored={vi.fn()} />
  </div>)
  const raw = await exportProjectBackup(memory)
  const file = new File([raw], 'synthetic-a-long-project-memory-backup-filename.json', { type: 'application/json' })
  fireEvent.change(screen.getByLabelText('Choose a memory backup to restore'), { target: { files: [file] } })
  await screen.findByRole('button', { name: 'Restore into this project' })
  await settle()
  expectNoHorizontalOverflow(screen.getByRole('region', { name: 'Project memory backup' }))
})
