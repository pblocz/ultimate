/**
 * The drawing of a page: one lane per line of history that is still open at a row, so a merge shows where its second
 * parent comes from and where it joins. Pure numbers, no React and no SVG, so the geometry is testable on its own.
 * A `.tsx` name keeps this module in the web project's file list, which holds the extensions' `.tsx` files.
 */

/** One commit's place in the drawing. */
export type GraphRow = {
  /** The commit's own lane, counted from 0 at the left. */
  lane: number
  /** A line runs from the row's top edge to the dot: the lane continues from the commit above. */
  up: boolean
  /** A line runs from the dot to the row's bottom edge: the lane continues below this commit. */
  down: boolean
  /** Lanes that draw a straight line through the row, from a commit above to a commit below. */
  through: number[]
  /** Lanes whose line ends at this row's dot: those branches join this commit. */
  joins: number[]
  /** Lanes that this row's dot opens: the second and later parents of a merge. */
  opens: number[]
}

/** A page's drawing: one row per commit, and how many lanes it uses. */
export type Graph = { rows: GraphRow[]; width: number }

/**
 * Give each commit a lane. A commit takes the lane of the child that waits for it, or the first free lane, and it
 * keeps that lane for its first parent; each other parent opens a lane of its own below the dot. A lane whose commit
 * was already taken by another lane joins at the dot. A parent outside the page keeps its lane open below the last row.
 */
export function layoutLanes(
  commits: readonly { sha: string; parents: readonly string[] }[],
): Graph {
  // Lane → the sha that lane waits for, or undefined for a free lane.
  const live: (string | undefined)[] = []
  const rows: GraphRow[] = []
  for (const commit of commits) {
    const before = live.slice()
    const waiting: number[] = []
    before.forEach((sha, lane) => {
      if (sha === commit.sha) waiting.push(lane)
    })
    let lane = waiting[0]
    if (lane === undefined) {
      lane = before.indexOf(undefined)
      if (lane === -1) {
        lane = before.length
        live.push(undefined)
      }
    }
    const joins = waiting.filter((one) => one !== lane)
    for (const one of joins) live[one] = undefined
    const [first, ...others] = commit.parents
    live[lane] = first
    const opens: number[] = []
    for (const parent of others) {
      // A lane that a join frees in this row is left empty, so the two curves do not draw on top of each other.
      let slot = live.findIndex(
        (sha, index) => sha === undefined && !joins.includes(index) && !opens.includes(index),
      )
      if (slot === -1) {
        slot = live.length
        live.push(undefined)
      }
      live[slot] = parent
      opens.push(slot)
    }
    const through: number[] = []
    before.forEach((sha, other) => {
      if (other === lane || sha === undefined || joins.includes(other)) return
      if (live[other] !== undefined) through.push(other)
    })
    rows.push({
      lane,
      up: before[lane] !== undefined,
      down: live[lane] !== undefined,
      through,
      joins,
      opens,
    })
  }
  const width = rows.reduce((most, row) => Math.max(most, widest(row)), 1)
  return { rows, width }
}

/** The lanes one row uses, counting from 1: its own and every lane a line or a curve of the row touches. */
const widest = (row: GraphRow) => Math.max(row.lane, ...row.through, ...row.joins, ...row.opens) + 1
