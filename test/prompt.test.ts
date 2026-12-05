import { mkdir, symlink, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import { expect, it, vi } from 'vitest'
import { context } from '../server/harness.ts'
import { Profile } from '../extensions/subagents/api.ts'
import { fauxServer, temp, removeTemp, until } from './helpers.ts'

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
  const server = await fauxServer({
    ultimateRoot: resolve('.'),
    projectRoot,
    userHome: home,
    home: join(home, 'state'),
  })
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
    server.vite.watcher.emit('change', settings)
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

async function renderPrompt(server: Awaited<ReturnType<typeof fauxServer>>, key: string) {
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
    const server = await fauxServer({
      ultimateRoot: resolve('.'),
      projectRoot,
      userHome: home,
      home: join(home, 'state'),
    })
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
    const server = await fauxServer({
      ultimateRoot: resolve('.'),
      projectRoot,
      userHome: home,
      home: join(home, 'state'),
    })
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

it('uses a short capability discovery pointer instead of listing disabled building blocks', async () => {
  const home = await temp()
  const projectRoot = join(home, 'workspace')
  try {
    await mkdir(join(projectRoot, '.ultimate'), { recursive: true })
    await writeFile(
      join(projectRoot, '.ultimate/settings.json'),
      JSON.stringify({ extensions: { disable: ['self', 'sounds', 'codemode'] } }),
    )
    const server = await fauxServer({
      ultimateRoot: resolve('.'),
      projectRoot,
      userHome: home,
      home: join(home, 'state'),
    })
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
