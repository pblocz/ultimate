import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it } from 'vitest'
import { readSettings } from '@ultimate/lib/settings.ts'
import { mermaidMode } from '../server.ts'
import { configuredMermaid } from '../settings.ts'

it('reads diagrams.mermaid from project settings over user settings, and ignores a rejected value in its layer', async () => {
  expect(configuredMermaid({})).toBeUndefined()
  expect(configuredMermaid({ diagrams: { mermaid: 'text' } })).toBe('text')
  // Anything else under `diagrams` is no setting.
  expect(configuredMermaid({ diagrams: 'text' })).toBeUndefined()
  expect(configuredMermaid({ diagrams: ['text'] })).toBeUndefined()

  const home = mkdtempSync(join(tmpdir(), 'diagrams-user-'))
  const root = mkdtempSync(join(tmpdir(), 'diagrams-project-'))
  try {
    const notices: string[] = []
    const resources = new Map<string, unknown>()
    const host = {
      userHome: home,
      projectSettings: () => readSettings(join(root, '.ultimate/settings.json')),
      notice: (message: string) => {
        notices.push(message)
      },
      resource: <T>(key: string, create: () => T) => {
        if (!resources.has(key)) resources.set(key, create())
        return resources.get(key) as T
      },
    }
    const write = (path: string, value: unknown) => {
      mkdirSync(join(path, '..'), { recursive: true })
      writeFileSync(path, JSON.stringify(value))
    }
    const projectPath = join(root, '.ultimate/settings.json')
    const userPath = join(home, '.ultimate/settings.json')

    // Neither file names the key: the block draws as an image.
    expect(await mermaidMode(host)).toBe('image')

    write(userPath, { diagrams: { mermaid: 'text' } })
    expect(await mermaidMode(host)).toBe('text')

    write(projectPath, { diagrams: { mermaid: 'image' } })
    expect(await mermaidMode(host)).toBe('image')

    // A value the setting does not allow is ignored in its layer: the user value applies, with one notice.
    write(projectPath, { diagrams: { mermaid: 'svg' } })
    expect(await mermaidMode(host)).toBe('text')
    expect(notices).toEqual([
      'Invalid diagrams.mermaid "svg" in project settings: expected "image" or "text"; ignoring it',
    ])
    expect(await mermaidMode(host)).toBe('text')
    expect(notices).toHaveLength(1)

    // With no valid user value either, the default applies.
    write(userPath, { diagrams: { mermaid: 'jpg' } })
    expect(await mermaidMode(host)).toBe('image')
    expect(notices).toHaveLength(2)
  } finally {
    rmSync(home, { recursive: true, force: true })
    rmSync(root, { recursive: true, force: true })
  }
})
