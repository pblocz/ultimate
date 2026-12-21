import { expect, it } from 'vitest'
import {
  extensionNeedsReload,
  inLocalPackage,
  isLocalManifest,
  localPackageRoots,
} from '../server/extension-reload.ts'

const previous = { enabled: true, path: '/extensions/tool' }
const entry = { enabled: true, path: '/extensions/tool', target: '/extensions/tool' }

it('reloads a new or changed extension and leaves an unchanged one alone', () => {
  expect(extensionNeedsReload(undefined, entry, entry.target, false)).toBe(true)
  expect(extensionNeedsReload(previous, { ...entry, enabled: false }, entry.target, false)).toBe(
    true,
  )
  expect(extensionNeedsReload(previous, { ...entry, path: '/other/tool' }, entry.target, false)).toBe(
    true,
  )
  expect(extensionNeedsReload(previous, entry, '/other/tool', false)).toBe(true)
  expect(extensionNeedsReload(previous, entry, entry.target, true)).toBe(true)
  expect(extensionNeedsReload(previous, entry, entry.target, false)).toBe(false)
})

it('takes only local package roots and recognizes the folders and manifests inside them', () => {
  const installed = [
    { source: './group', scope: 'user' as const, base: '/work', root: '/packages/group' },
    { source: './other', scope: 'user' as const, base: '/work', root: '/packages/other' },
    { source: 'npm:tools', scope: 'user' as const, base: '/work', root: '/npm/tools' },
    { source: 'git:example.test/team/tools', scope: 'project' as const, base: '/work', root: '/git/tools' },
  ]
  const roots = localPackageRoots(installed)
  expect(roots).toEqual(['/packages/group', '/packages/other'])
  expect(inLocalPackage(roots, '/packages/group')).toBe(true)
  expect(inLocalPackage(roots, '/packages/group/coding/tool/server.ts')).toBe(true)
  expect(inLocalPackage(roots, '/packages/group-other/coding/tool/server.ts')).toBe(false)
  expect(inLocalPackage(roots, '/packages/other/server.ts')).toBe(true)
  expect(inLocalPackage(roots, '/packages/elsewhere/server.ts')).toBe(false)
  expect(isLocalManifest(roots, '/packages/group/package.json')).toBe(true)
  expect(isLocalManifest(roots, '/packages/other/package.json')).toBe(true)
  expect(isLocalManifest(roots, '/packages/group/other/package.json')).toBe(false)
  expect(isLocalManifest(roots, '/packages/group-other/package.json')).toBe(false)
})
