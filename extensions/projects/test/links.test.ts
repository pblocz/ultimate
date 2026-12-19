import { expect, it } from 'vitest'
import { target } from '@ultimate/ext/projects/links.ts'
import type { RunningProject } from '@ultimate/ext/projects/refs.ts'

const other: RunningProject = { name: 'workspace', url: 'http://127.0.0.1:4748', current: false }
const here: RunningProject = { name: 'ulti-agent', url: 'http://127.0.0.1:4747', current: true }

it('links no row for this project', () => {
  expect(target(here, { protocol: 'http:', hostname: 'localhost' })).toBeUndefined()
  expect(target(here, { protocol: 'http:', hostname: '192.168.1.151' })).toBeUndefined()
})

it('links to the loopback URL from a loopback page', () => {
  for (const hostname of ['127.0.0.1', 'localhost', '[::1]', 'ultimate.localhost'])
    expect(target(other, { protocol: 'http:', hostname })).toBe('http://127.0.0.1:4748/')
})

it("links to the page's own host on the project's port from any other page", () => {
  expect(target(other, { protocol: 'http:', hostname: '192.168.1.151' })).toBe(
    'http://192.168.1.151:4748/',
  )
  expect(target(other, { protocol: 'https:', hostname: 'my-machine.example.com' })).toBe(
    'https://my-machine.example.com:4748/',
  )
  // A name that only ends or starts like a loopback name is another machine.
  for (const hostname of [
    'notlocalhost',
    'localhost.example.com',
    'app.localhost.example.com',
    '127.0.0.1.example.com',
  ])
    expect(target(other, { protocol: 'http:', hostname })).toBe(`http://${hostname}:4748/`)
})

it('links a remote project to its configured URL from every page', () => {
  const remote: RunningProject = {
    name: 'assist',
    url: 'https://laptop.tailnet:8443',
    current: false,
    remote: true,
  }
  expect(target(remote, { protocol: 'http:', hostname: '127.0.0.1' })).toBe(
    'https://laptop.tailnet:8443/',
  )
  expect(target(remote, { protocol: 'http:', hostname: '192.0.2.10' })).toBe(
    'https://laptop.tailnet:8443/',
  )
  const metrics: RunningProject = {
    name: 'metrics',
    url: 'https://metrics.example.com',
    current: false,
    remote: true,
  }
  expect(target(metrics, { protocol: 'http:', hostname: '127.0.0.1' })).toBe(
    'https://metrics.example.com/',
  )
})
