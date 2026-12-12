import { mkdir, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it, vi } from 'vitest'
import { fauxAssistantMessage } from '@earendil-works/pi-ai/providers/faux'
import { context } from '../server/harness.ts'
import { Profile } from '../extensions/subagents/api.ts'
import { sharedSource, temp, removeTemp, until } from './helpers.ts'
import { extensionHarness } from './extension-harness.ts'

async function fixture(home: string, projectRoot: string, watchSources = false) {
  await mkdir(join(home, '.ultimate'), { recursive: true })
  await writeFile(
    join(home, '.ultimate/settings.json'),
    JSON.stringify({ extensions: { disable: ['web', 'update'] } }),
  )
  return extensionHarness({
    ultimateRoot: watchSources ? await sharedSource() : resolve('.'),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
    watchSources,
  })
}

it('renders only enabled guidance and adds the self skill live', async () => {
  const home = await temp()
  vi.stubEnv('PI_CODING_AGENT_DIR', join(home, 'pi'))
  // Pi's personal instructions and skills stay with Pi; Ultimate's come from ~/.ultimate.
  for (const [dir, owner] of [
    ['pi', 'Pi'],
    ['.ultimate', 'Ultimate'],
  ]) {
    const skill = join(home, dir, 'skills', `${owner.toLowerCase()}-only`)
    await mkdir(skill, { recursive: true })
    await writeFile(join(home, dir, 'AGENTS.md'), `${owner} personal instructions.`)
    await writeFile(
      join(skill, 'SKILL.md'),
      `---\nname: ${owner.toLowerCase()}-only\ndescription: ${owner} skill\n---\n`,
    )
  }
  const projectRoot = join(home, 'project')
  await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
  const settings = join(projectRoot, '.ultimate/settings.json')
  await writeFile(settings, JSON.stringify({ extensions: { disable: ['self'] } }))
  const server = await fixture(home, projectRoot, true)
  try {
    async function render(cwd = projectRoot, useEnv = true) {
      const agent = await server.root.agent(context)
      const sections: Record<string, string> = {}
      for (const extension of server.host.registry.snapshot().installed()) {
        if (!['prompt', 'self'].includes(extension.name)) continue
        for (const section of extension.sections ?? []) {
          const value = await section.render(
            {
              conversationId: server.root.id,
              agent: { ...agent, cwd },
              env: useEnv ? { cwd } : undefined,
              read: server.harness,
            } as unknown as Parameters<typeof section.render>[0],
            context,
          )
          if (value) sections[section.key] = value
        }
      }
      return sections
    }
    const withoutSelf = await render()
    expect(withoutSelf.self).toBeUndefined()
    expect(withoutSelf.skills ?? '').not.toContain('<name>maintain-ultimate</name>')

    await writeFile(settings, '{}')
    server.vite!.watcher.emit('change', settings)
    await until(() => !!server.host.registry.snapshot().extension('self'))
    const withSelf = await render()
    // Self guidance is a skill: the prompt lists its name and description, not its procedure.
    expect(withSelf.self).toBeUndefined()
    expect(withSelf.skills).toContain('<name>maintain-ultimate</name>')
    expect(withSelf.skills).not.toContain('Call restart only after')
    // The neutral prompt names no Git command and no work checkout.
    expect(withSelf.self_awareness).not.toContain('git log')
    expect(withSelf.building_blocks).not.toContain('work checkout')
    expect(withSelf.principles).toBeUndefined()

    const checkout = join(home, 'isolated-work')
    await mkdir(checkout)
    await writeFile(join(checkout, 'AGENTS.md'), 'Isolated project instructions.')
    const localSkill = join(checkout, '.pi/skills/isolated-only')
    await mkdir(localSkill, { recursive: true })
    await writeFile(
      join(localSkill, 'SKILL.md'),
      '---\nname: isolated-only\ndescription: Effective-directory skill\n---\nInspect this directory.',
    )
    for (const useEnv of [true, false]) {
      const isolated = await render(checkout, useEnv)
      expect(isolated.cwd).toBe(checkout)
      expect(isolated.environment).toContain(`Effective working directory: ${checkout}`)
      expect(isolated.environment).toContain(`Shared workspace: ${projectRoot}`)
      expect(isolated.environment).toContain(`Installed application: ${server.host.ultimateRoot}`)
      expect(isolated.project_context).toContain('Isolated project instructions.')
      expect(isolated.project_context).toContain('Ultimate personal instructions.')
      expect(isolated.project_context).not.toContain('Pi personal instructions.')
      expect(isolated.skills).toContain('ultimate-only')
      expect(isolated.skills).not.toContain('pi-only')
      expect(isolated.skills).toContain('<name>isolated-only</name>')
    }
    expect((await render()).skills).not.toContain('<name>isolated-only</name>')
    const folder = join(home, '.ultimate/agents')
    await mkdir(folder, { recursive: true })
    for (const [name, skills] of [
      ['limited', '[ultimate-only]'],
      ['none', '[]'],
    ])
      await writeFile(
        join(folder, `${name}.md`),
        `---\nname: ${name}\ndescription: Test\nskills: ${skills}\n---\nFollow the selected persona.\n`,
      )
    const listed = async (name: string) => {
      await server.harness.commit(async (tx) => {
        ;(await tx.doc(Profile, server.root.id)).definition = name
      }, context)
      return (await render()).skills
    }
    const limited = await listed('limited')
    expect(limited).toContain('<name>ultimate-only</name>')
    expect(limited).not.toContain('<name>maintain-ultimate</name>')
    expect(await listed('none')).toBeUndefined()
  } finally {
    await server.close()
    await removeTemp(home)
  }
})

async function renderPrompt(server: Awaited<ReturnType<typeof fixture>>, key: string) {
  const section = server.host.registry
    .snapshot()
    .extension('prompt')!
    .sections!.find((entry) => entry.key === key)!
  return section.render(
    {
      conversationId: server.root.id,
      agent: await server.root.agent(context),
      read: server.harness,
    } as unknown as Parameters<typeof section.render>[0],
    context,
  )
}

/** The same section for an agent with no tools: no `read`, no `bash`, so it can open no skill file. */
async function renderWithoutTools(server: Awaited<ReturnType<typeof fixture>>, key: string) {
  const section = server.host.registry
    .snapshot()
    .extension('prompt')!
    .sections!.find((entry) => entry.key === key)!
  const agent = await server.root.agent(context)
  return section.render(
    {
      conversationId: server.root.id,
      agent: { ...agent, tools: [] },
      read: server.harness,
    } as unknown as Parameters<typeof section.render>[0],
    context,
  )
}

it('renders linked shared AGENTS.md from the Ultimate user directory once with workspace instructions', async () => {
  const home = await temp()
  const projectRoot = join(home, 'workspace')
  const shared = join(home, 'shared')
  const userDir = join(home, '.ultimate')
  const guidance = 'Shared test guidance. Read the `asd-ste100` skill for the full guide.'
  try {
    for (const dir of [projectRoot, shared, userDir]) await mkdir(dir)
    await writeFile(join(shared, 'AGENTS.md'), guidance)
    await symlink(join(shared, 'AGENTS.md'), join(userDir, 'AGENTS.md'))
    await writeFile(join(projectRoot, 'AGENTS.md'), 'Workspace test guidance.')
    const server = await fixture(home, projectRoot)
    try {
      const projectContext = await renderPrompt(server, 'project_context')
      expect(projectContext?.split(guidance)).toHaveLength(2)
      expect(projectContext).toContain('Workspace test guidance.')
    } finally {
      await server.close()
    }
  } finally {
    await removeTemp(home)
  }
})

it('lists the asd-ste100 skill from the shared skills link without loading its body', async () => {
  const home = await temp()
  const projectRoot = join(home, 'workspace')
  const sharedSkills = join(home, 'shared/skills')
  const userDir = join(home, '.ultimate')
  const body = 'Full technical English procedure body marker.'
  try {
    await mkdir(projectRoot)
    await mkdir(userDir)
    await mkdir(join(sharedSkills, 'asd-ste100'), { recursive: true })
    await writeFile(
      join(sharedSkills, 'asd-ste100/SKILL.md'),
      `---\nname: asd-ste100\ndescription: Read before writing documentation or long prose.\n---\n${body}\n`,
    )
    await symlink(sharedSkills, join(userDir, 'skills'))
    const server = await fixture(home, projectRoot)
    try {
      const skills = await renderPrompt(server, 'skills')
      expect(skills).toContain('<name>asd-ste100</name>')
      expect(skills).toContain('Read before writing documentation or long prose.')
      expect(skills).not.toContain(body)
    } finally {
      await server.close()
    }
  } finally {
    await removeTemp(home)
  }
})

it('carries the body of a skill marked always, and only where the persona lists it', async () => {
  const home = await temp()
  const projectRoot = join(home, 'workspace')
  const userSkills = join(home, '.ultimate/skills')
  const marked = ['house-style', 'always: true', 'Write short sentences.'] as const
  try {
    await mkdir(projectRoot)
    await mkdir(join(home, '.ultimate/agents'), { recursive: true })
    for (const [name, mark, body] of [
      marked,
      ['on-demand', '', 'Read this only when the task matches.'],
      ['explicit-off', 'always: false', 'Never in the prompt.'],
    ] as const) {
      await mkdir(join(userSkills, name), { recursive: true })
      await writeFile(
        join(userSkills, name, 'SKILL.md'),
        `---\nname: ${name}\ndescription: ${name} skill\n${mark}\n---\n${body}\n`,
      )
    }
    // A persona that names one skill: the field narrows the bodies as it narrows the list.
    await writeFile(
      join(home, '.ultimate/agents/plain.md'),
      '---\nname: plain\ndescription: Narrow persona\nskills: [on-demand]\n---\nFollow the persona.\n',
    )
    const server = await fixture(home, projectRoot)
    try {
      const skills = await renderPrompt(server, 'skills')
      // The body is in the prompt, and the skill is not listed for a read as well.
      expect(skills).toContain('<skill name="house-style"')
      expect(skills).toContain('Write short sentences.')
      expect(skills).toContain('These skills are always active')
      expect(skills).not.toContain('<name>house-style</name>')
      expect(skills).toContain('<name>on-demand</name>')
      expect(skills).not.toContain('Read this only when the task matches.')
      expect(skills).not.toContain('Never in the prompt.')

      server.host.faux!.setResponses([fauxAssistantMessage('Seen.')])
      const input = await server.root.submit({ type: 'input', content: 'Hello' }, context)
      expect(await input.wait(context)).toMatchObject({ status: 'done' })
      const { items } = await server.root.entries({}, 100, undefined, context)
      const system = items.find((row) => row.kind === 'pi.system')?.model?.[0]
      expect(system).toMatchObject({
        role: 'system',
        sections: { skills: expect.stringContaining('Write short sentences.') },
      })
      expect(items.filter((row) => row.kind === 'pi.user').map((row) => row.model?.[0])).toEqual([
        expect.objectContaining({ role: 'user', content: 'Hello' }),
      ])

      // Text the host supplies needs no reader tool, so an agent without one still carries it; its on-demand list stays
      // hidden, since such an agent cannot open a skill file.
      const withoutTools = await renderWithoutTools(server, 'skills')
      expect(withoutTools).toContain('<skill name="house-style"')
      expect(withoutTools).toContain('Write short sentences.')
      expect(withoutTools).not.toContain('<available_skills>')
      expect(withoutTools).not.toContain('<name>on-demand</name>')

      await server.harness.commit(async (tx) => {
        ;(await tx.doc(Profile, server.root.id)).definition = 'plain'
      }, context)
      const narrowed = await renderPrompt(server, 'skills')
      expect(narrowed).toContain('<name>on-demand</name>')
      expect(narrowed).not.toContain('house-style')
      expect(narrowed).not.toContain('Write short sentences.')

      await server.harness.commit(async (tx) => {
        delete (await tx.doc(Profile, server.root.id)).definition
      }, context)
      // The mark is read from the file on every request: a change needs no restart, only the next turn.
      await writeFile(
        join(userSkills, 'house-style/SKILL.md'),
        `---\nname: house-style\ndescription: house-style skill\nalways: false\n---\n${marked[2]}\n`,
      )
      const off = await renderPrompt(server, 'skills')
      expect(off).toContain('<name>house-style</name>')
      expect(off).not.toContain('Write short sentences.')
      expect(off).not.toContain('These skills are always active')
    } finally {
      await server.close()
    }
  } finally {
    await removeTemp(home)
  }
})

it('uses a short capability discovery pointer instead of listing disabled building blocks', async () => {
  const home = await temp()
  const projectRoot = join(home, 'workspace')
  try {
    await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
    await writeFile(
      join(projectRoot, '.ultimate/settings.json'),
      JSON.stringify({ extensions: { disable: ['self', 'sounds', 'codemode'] } }),
    )
    const server = await fixture(home, projectRoot)
    try {
      const blocks = await renderPrompt(server, 'building_blocks')
      expect(blocks).toBeTruthy()
      expect.soft(blocks).not.toMatch(/^\s*- (self|sounds):/m)
      expect.soft(blocks).not.toMatch(/\bcodemode\b|ultimate\.extensions\(/i)
      expect.soft(blocks).toMatch(/\S+\.md\b/)
      expect.soft(blocks!.length).toBeLessThan(600)
    } finally {
      await server.close()
    }
  } finally {
    await removeTemp(home)
  }
})
