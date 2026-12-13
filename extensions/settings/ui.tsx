/**
 * Settings for other extensions' browser code: the `settings.section` point one section of the page fills, and
 * `openSettings`, which shows the page at one section.
 */
import { useSyncExternalStore } from 'react'
import type { ComponentType } from 'react'
import { definePoint } from '@/sdk'
import type { UltimateActions } from '@/sdk'
import { uiState } from '@/sdk/client.ts'

/** One section of the Settings page, supplied by the extension that owns its behavior. */
export interface Section {
  /** Stable id, what a command and the durable open set name: `models`, `agents`, `extensions`. */
  id: string
  /** The row's title. */
  title: string
  /** One line at the row's right, such as `3 logins`; a section without one shows only its title. */
  summary?: string
  /** What the row shows while it is open. */
  body: ComponentType
}

/** The page's sections: every extension that provides it adds one. */
export const SettingsSection = definePoint<null, Section>('settings.section')

/** The full-screen surface the page fills. */
export const SETTINGS_SURFACE = 'settings'
/**
 * Durable UI state: the ids of the rows that are open. A command writes it, so a section a command asked for is open
 * the next time the page shows, and in the next tab and after a reload.
 */
export const OPEN_KEY = 'ext.settings.open'

const names = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((name): name is string => typeof name === 'string') : []

/** The open rows, as the page shows them. */
export const openSections = () => names(uiState.get(OPEN_KEY))

/** The open rows after a command asks for `id`: unchanged while its row is open already. */
export function openedBy(open: readonly string[], id: string) {
  return open.includes(id) ? [...open] : [...open, id]
}

/** The section a command last asked for, with a count of requests so a repeated one asks again. */
export interface SectionRequest {
  /** The section to scroll to; undefined for **Open settings**, which opens none by itself. */
  id?: string
  /** Increases with each request. */
  count: number
}

let request: SectionRequest = { count: 0 }
const listeners = new Set<() => void>()

/** The request the page handles, as it stands. */
export const sectionRequest = () => request
/** Take the request: the page has shown and scrolled to it, so the next visit opens nothing by itself. */
export function tookRequest() {
  request = { count: request.count }
  for (const listener of listeners) listener()
}

/**
 * Show the Settings page: at section `id`, whose row opens when it is closed and scrolls into view, or with no section
 * of its own when `id` is left out.
 */
export function openSettings(actions: Pick<UltimateActions, 'showSurface'>, id?: string) {
  if (id) uiState.set(OPEN_KEY, openedBy(openSections(), id))
  request = { ...(id === undefined ? {} : { id }), count: request.count + 1 }
  for (const listener of listeners) listener()
  actions.showSurface(SETTINGS_SURFACE)
}

/** The request the page handles: it re-renders when a command asks for a section. */
export function useSectionRequest(): SectionRequest {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener)
      return () => {
        listeners.delete(listener)
      }
    },
    sectionRequest,
  )
}
