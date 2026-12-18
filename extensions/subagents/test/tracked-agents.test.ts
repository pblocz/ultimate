import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { parseDefinition } from '@ultimate/lib/agents.ts'

it('parses the tracked reviewer overlays without the removed fast field', () => {
  for (const name of ['reviewer-architecture', 'reviewer-simplicity']) {
    const path = resolve(`.ultimate/agents/${name}.md`)
    const definition = parseDefinition(readFileSync(path, 'utf8'), path)
    expect(definition.name).toBe(name)
    expect(definition).not.toHaveProperty('fast')
  }
})
