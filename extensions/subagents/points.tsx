/** Subagents' points on another extension's UI: a child's badge, its landing result and its checkout icon. */
import type { ReactNode } from 'react'
import { definePoint } from '@/sdk'

/** A badge on a child's call card, by the child's id (workspaces shows its worktree). Nothing while nothing provides it. */
export const ChildBadge = definePoint<number, ReactNode>('subagents.child-badge')
/**
 * The result of a `subagent` call's `land` or `discard` action (workspaces renders what landed). Undefined shows the
 * plain output.
 */
export const ChildResult = definePoint<{ action: string; output: string }, ReactNode | undefined>(
  'subagents.child-result',
)

/** The isolated-checkout icon of child `id` (workspaces shows it while the child has a worktree). Nothing without one. */
export const ChildIsolated = definePoint<number, ReactNode>('subagents.child-isolated')
