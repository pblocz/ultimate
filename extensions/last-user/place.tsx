import { useSyncExternalStore } from 'react'
import { useTranscriptScroll } from '@/sdk'

/** Whether the row of `entryId` in the transcript's content sits wholly above its view. */
export function rowAbove(
  scroll: Element | null,
  content: Element | null,
  entryId: number | undefined,
): boolean {
  if (!scroll || !content || entryId === undefined) return false
  const row = content.querySelector(`[data-entry-id="${entryId}"]`)
  return row !== null && row.getBoundingClientRect().bottom <= scroll.getBoundingClientRect().top
}

/** Calls `onChange` when the view scrolls, or the view or the row changes size. */
export function watchRow(
  scroll: Element | null,
  content: Element | null,
  entryId: number | undefined,
  onChange: () => void,
): () => void {
  if (!scroll || !content || entryId === undefined) return () => {}
  scroll.addEventListener('scroll', onChange, { passive: true })
  const resize = new ResizeObserver(onChange)
  resize.observe(scroll)
  resize.observe(content)
  const row = content.querySelector(`[data-entry-id="${entryId}"]`)
  if (row) resize.observe(row)
  return () => {
    scroll.removeEventListener('scroll', onChange)
    resize.disconnect()
  }
}

/** Whether the row of `entryId` is above the transcript's view, kept current on scroll and resize. */
export function useRowAbove(entryId: number | undefined): boolean {
  const { scrollRef, contentRef } = useTranscriptScroll()
  return useSyncExternalStore(
    (onChange) => watchRow(scrollRef.current, contentRef.current, entryId, onChange),
    () => rowAbove(scrollRef.current, contentRef.current, entryId),
  )
}
