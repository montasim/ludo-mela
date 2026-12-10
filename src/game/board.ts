// Board geometry for a 15×15 Ludo board. Units are grid cells; (0,0) is the top-left corner.

export const COLORS = ['red', 'green', 'yellow', 'blue'] as const
export type Color = (typeof COLORS)[number]

/** Turn order is clockwise: red (top-left) → green (top-right) → yellow (bottom-right) → blue (bottom-left). */
export const SEATS: Record<2 | 3 | 4, Color[]> = {
  2: ['red', 'yellow'],
  3: ['red', 'green', 'yellow'],
  4: ['red', 'green', 'yellow', 'blue'],
}

// Token positions are counted per player: -1 = yard, 0..50 = main track, 51..55 = home column, 56 = finished.
export const YARD = -1
export const LAST_TRACK = 50
export const FINISH = 56
export const TRACK_LEN = 52

export type Cell = readonly [row: number, col: number]
export type Point = { x: number; y: number }

const range = (a: number, b: number) =>
  Array.from({ length: Math.abs(b - a) + 1 }, (_, i) => (a <= b ? a + i : a - i))

/** The 52 shared track cells, clockwise, starting at red's start cell. */
export const TRACK: Cell[] = [
  ...range(1, 5).map((c) => [6, c] as const),
  ...range(5, 0).map((r) => [r, 6] as const),
  [0, 7],
  ...range(0, 5).map((r) => [r, 8] as const),
  ...range(9, 14).map((c) => [6, c] as const),
  [7, 14],
  ...range(14, 9).map((c) => [8, c] as const),
  ...range(9, 14).map((r) => [r, 8] as const),
  [14, 7],
  ...range(14, 9).map((r) => [r, 6] as const),
  ...range(5, 0).map((c) => [8, c] as const),
  [7, 0],
  [6, 0],
]

export const START: Record<Color, number> = { red: 0, green: 13, yellow: 26, blue: 39 }

/** Start cells plus the star 8 steps after each start. Tokens here cannot be captured. */
export const SAFE = new Set([0, 8, 13, 21, 26, 34, 39, 47])

export const HOME_COLUMN: Record<Color, Cell[]> = {
  red: range(1, 5).map((c) => [7, c] as const),
  green: range(1, 5).map((r) => [r, 7] as const),
  yellow: range(13, 9).map((c) => [7, c] as const),
  blue: range(13, 9).map((r) => [r, 7] as const),
}

/** Token spots inside a yard, offset from its top-left corner. Spread out so the dice fits in the middle. */
export const YARD_SLOT = [1.8, 4.2] as const

/** Top-left cell of each 6×6 yard. */
export const YARD_ORIGIN: Record<Color, Cell> = {
  red: [0, 0],
  green: [0, 9],
  yellow: [9, 9],
  blue: [9, 0],
}

const FINISH_POINT: Record<Color, Point> = {
  red: { x: 6.6, y: 7.5 },
  green: { x: 7.5, y: 6.6 },
  yellow: { x: 8.4, y: 7.5 },
  blue: { x: 7.5, y: 8.4 },
}

const center = ([r, c]: Cell): Point => ({ x: c + 0.5, y: r + 0.5 })

/** Shared-track index for a token, or null when it is in the yard, home column or finished. */
export function trackIndex(color: Color, pos: number): number | null {
  return pos >= 0 && pos <= LAST_TRACK ? (START[color] + pos) % TRACK_LEN : null
}

/** Center point (in cell units) where a token is drawn. */
export function tokenPoint(color: Color, pos: number, token: number): Point {
  if (pos === YARD) {
    const [r, c] = YARD_ORIGIN[color]
    return { x: c + YARD_SLOT[token % 2], y: r + YARD_SLOT[Math.floor(token / 2)] }
  }
  if (pos === FINISH) return FINISH_POINT[color]
  if (pos > LAST_TRACK) return center(HOME_COLUMN[color][pos - LAST_TRACK - 1])
  return center(TRACK[trackIndex(color, pos)!])
}

/** Every point a token passes through when moving from `from` to `to` (inclusive). */
export function pathPoints(color: Color, token: number, from: number, to: number): Point[] {
  if (from === YARD || to === YARD || to < from) return [tokenPoint(color, from, token), tokenPoint(color, to, token)]
  return range(from, to).map((p) => tokenPoint(color, p, token))
}

/**
 * Arrow shortcuts. A corner arrow's tail is the track square just before one of the 4 diagonal
 * hops (e.g. red's square 4 → 5); any token landing there slides to the next square.
 * A rounded arrow's tail sits 2 squares before a color's turn-in; that color's tokens landing
 * there slide straight into the first square of their home lane.
 */
export const CORNER_TAILS = new Set(
  TRACK.flatMap((cell, i) => {
    const next = TRACK[(i + 1) % TRACK_LEN]
    return cell[0] !== next[0] && cell[1] !== next[1] ? [i] : []
  }),
)
export const UTURN_TAIL = LAST_TRACK - 2

/**
 * The points a token glides through when it takes the arrow from its tail `via`: straight across
 * a corner arrow, or around the rounded arrow (same frame as the drawing in BoardArt's TurnArrow).
 */
export function slidePoints(color: Color, via: number, token: number): Point[] {
  if (via !== UTURN_TAIL) return [tokenPoint(color, via, token), tokenPoint(color, via + 1, token)]
  const last = TRACK[(START[color] + LAST_TRACK) % TRACK_LEN]
  const prev = TRACK[(START[color] + LAST_TRACK - 1) % TRACK_LEN]
  const [hr, hc] = HOME_COLUMN[color][0]
  const d = [hc - last[1], hr - last[0]]
  const s = [last[1] - prev[1], last[0] - prev[0]]
  const at = (x: number, y: number) => ({ x: s[0] * x + d[0] * y + hc + 0.5, y: s[1] * x + d[1] * y + hr + 0.5 })
  return [at(-1, 0), at(-1, -0.5), at(-0.5, -1), at(0, -0.5), at(0, 0)]
}

/** Where a token that lands on `pos` ends up when arrow shortcuts are on (null: no arrow there). */
export function arrowJump(color: Color, pos: number): number | null {
  if (pos === UTURN_TAIL) return LAST_TRACK + 1
  const cell = trackIndex(color, pos)
  return cell !== null && CORNER_TAILS.has(cell) ? pos + 1 : null
}
