import { expect, it } from 'vitest'
import { parsePackageSource } from '../server/extension-packages.ts'

it('reads the npm, Git and local source forms that Pi reads', () => {
  expect(parsePackageSource('npm:@scope/tools@1.2.3')).toEqual({
    type: 'npm',
    spec: '@scope/tools@1.2.3',
    name: '@scope/tools',
  })
  expect(parsePackageSource('npm:tools')).toEqual({ type: 'npm', spec: 'tools', name: 'tools' })
  expect(parsePackageSource('git:github.com/team/tools@v1')).toEqual({
    type: 'git',
    repo: 'https://github.com/team/tools',
    host: 'github.com',
    path: 'team/tools',
    ref: 'v1',
  })
  expect(parsePackageSource('git:git@github.com:team/tools.git')).toEqual({
    type: 'git',
    repo: 'git@github.com:team/tools',
    host: 'github.com',
    path: 'team/tools',
  })
  expect(parsePackageSource('https://git.example.com/group/team/tools.git@main')).toEqual({
    type: 'git',
    repo: 'https://git.example.com/group/team/tools.git',
    host: 'git.example.com',
    path: 'group/team/tools',
    ref: 'main',
  })
  expect(parsePackageSource('ssh://git@example.com:2222/team/tools')).toMatchObject({
    type: 'git',
    host: 'example.com',
    path: 'team/tools',
  })
  expect(parsePackageSource('./tools')).toEqual({ type: 'local', path: './tools' })
  expect(parsePackageSource('file:///srv/tools')).toEqual({ type: 'local', path: '/srv/tools' })
})

it('refuses a source that names nothing installable', () => {
  expect(() => parsePackageSource('npm:')).toThrow('not an npm package name')
  expect(() => parsePackageSource('npm:Bad Name')).toThrow('not an npm package name')
  expect(() => parsePackageSource('git:team/tools')).toThrow('no Git host')
  for (const source of [
    'git:github.com/tools',
    'git:github.com/team/../tools',
    'git:github.com/team/tools@',
  ])
    expect(() => parsePackageSource(source)).toThrow(`${source}: not a Git repository source`)
  expect(() => parsePackageSource('github:team/tools')).toThrow('unknown source type')
})
