// Placeholder board illustration. Replace this whole component (or swap in an <img> of your own
// 15×15-grid board artwork) — token positions only depend on the grid, not on this drawing.
import { COLORS, HOME_COLUMN, LAST_TRACK, SAFE, START, TRACK, YARD_ORIGIN, YARD_SLOT, type Cell, type Color } from '#/game/board'
import { PALETTE } from './palette'
import { useBoardTheme } from './theme'

const star = (cx: number, cy: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 ? r * 0.45 : r
    return `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`
  }).join(' ')

const startColor = Object.fromEntries(COLORS.map((c) => [START[c], c])) as Record<number, Color>

// Center triangles point from each side toward the middle.
const TRIANGLES: Record<Color, string> = {
  red: '6,6 7.5,7.5 6,9',
  green: '6,6 9,6 7.5,7.5',
  yellow: '9,6 9,9 7.5,7.5',
  blue: '6,9 7.5,7.5 9,9',
}

// Board arrows: a thin line with a feathered tail and a notched head, like a printed board marking.
type V = [number, number] // [x, y] in board units
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k]
const pts = (...p: V[]) => p.map((q) => q.join(',')).join(' ')

/** Notched arrowhead with its tip at `tip`, pointing along unit vector `t`. */
const head = (tip: V, t: V) => {
  const n: V = [-t[1], t[0]]
  return pts(tip, add(add(tip, t, -0.26), n, 0.14), add(tip, t, -0.17), add(add(tip, t, -0.26), n, -0.14))
}
/** Feathered tail at `end`, for a line travelling along `t`. */
const tail = (end: V, t: V) => {
  const n: V = [-t[1], t[0]]
  return pts(add(end, t, 0.1), add(add(end, t, 0.02), n, 0.12), add(add(end, t, -0.16), n, 0.12), add(end, t, -0.06), add(add(end, t, -0.16), n, -0.12), add(add(end, t, 0.02), n, -0.12))
}

/**
 * Rounded U-turn at the end of each arm: from the outer column, over the top, down into the
 * color's home lane. Drawn in a local frame (lane points +y, outer column at x = -1, home lane at
 * x = 0, origin = first home-lane square) and mapped onto the board for each color.
 */
function TurnArrow({ color, ink }: { color: Color; ink: string }) {
  const last = TRACK[(START[color] + LAST_TRACK) % TRACK.length]
  const prev = TRACK[(START[color] + LAST_TRACK - 1) % TRACK.length]
  const [hr, hc] = HOME_COLUMN[color][0]
  const d = [hc - last[1], hr - last[0]] // lane direction, as [x, y]
  const s = [last[1] - prev[1], last[0] - prev[0]] // from the outer column toward the lane
  return (
    <g transform={`matrix(${s[0]} ${s[1]} ${d[0]} ${d[1]} ${hc + 0.5} ${hr + 0.5})`} fill={ink}>
      <path d="M -1 -0.04 L -1 -0.5 A 0.5 0.5 0 0 1 0 -0.5 L 0 -0.04" fill="none" stroke={ink} strokeWidth="0.047" strokeLinecap="round" />
      <polygon points={tail([-1, 0], [0, -1])} />
      <polygon points={head([0, 0.13], [0, 1])} />
    </g>
  )
}

/**
 * The 4 inner corners where the path hops diagonally from one arm to the next (e.g. square 4 → 5).
 * Found from the track itself: consecutive cells that differ in both row and column.
 */
const CORNER_HOPS = TRACK.flatMap((to, i) => {
  const from = TRACK[(i + TRACK.length - 1) % TRACK.length]
  return from[0] !== to[0] && from[1] !== to[1] ? [{ from, to }] : []
})

/** Diagonal arrow through the shared corner point: tail in the square it leaves, head in the one it lands on. */
function CornerArrow({ from, to, ink }: { from: Cell; to: Cell; ink: string }) {
  const t: V = [Math.SQRT1_2 * Math.sign(to[1] - from[1]), Math.SQRT1_2 * Math.sign(to[0] - from[0])]
  const p: V = [(from[1] + to[1]) / 2 + 0.5, (from[0] + to[0]) / 2 + 0.5] // the corner point between them
  const [a, b] = [add(p, t, -0.62), add(p, t, 0.62)]
  return (
    <g fill={ink}>
      <path d={`M ${a.join(' ')} L ${add(b, t, -0.15).join(' ')}`} stroke={ink} strokeWidth="0.047" strokeLinecap="round" />
      <polygon points={tail(a, t)} />
      <polygon points={head(b, t)} />
    </g>
  )
}

export function BoardArt({ arrows = true }: { arrows?: boolean }) {
  const t = useBoardTheme()
  return (
    <svg viewBox="0 0 15 15" className="absolute inset-0 size-full" aria-hidden>
      <rect x="0" y="0" width="15" height="15" rx="0.82" fill={t.surface} />

      {COLORS.map((c) => {
        const [r, col] = YARD_ORIGIN[c]
        const p = PALETTE[c]
        return (
          <g key={c}>
            <rect x={col + 0.12} y={r + 0.12} width="5.76" height="5.76" rx="0.7" fill={p.base} />
            {/* the token panel sits slightly sunk into the yard */}
            <rect x={col + 1.1} y={r + 1.1} width="3.8" height="3.8" rx="0.6" fill="#000000" opacity="0.16" />
            <rect x={col + 1.1} y={r + 1.17} width="3.8" height="3.73" rx="0.6" fill={t.yard} />
            {[0, 1, 2, 3].map((i) => (
              <circle key={i} cx={col + YARD_SLOT[i % 2]} cy={r + YARD_SLOT[Math.floor(i / 2)]} r="0.62" fill={p.light} stroke={p.base} strokeWidth="0.08" />
            ))}
          </g>
        )
      })}

      {TRACK.map(([r, c], i) => {
        const owner = startColor[i]
        return (
          <g key={i}>
            <rect x={c + 0.04} y={r + 0.04} width="0.92" height="0.92" rx="0.14" fill={owner ? PALETTE[owner].base : t.square} stroke={t.line} strokeWidth="0.04" />
            {SAFE.has(i) && !owner && <polygon points={star(c + 0.5, r + 0.5, 0.32)} fill={t.star} opacity="0.9" />}
            {owner && <polygon points={star(c + 0.5, r + 0.5, 0.3)} fill="#ffffff" opacity="0.85" />}
          </g>
        )
      })}

      {COLORS.map((c) =>
        HOME_COLUMN[c].map(([r, col], i) => (
          <rect key={`${c}${i}`} x={col + 0.04} y={r + 0.04} width="0.92" height="0.92" rx="0.14" fill={PALETTE[c].base} opacity={0.72 + i * 0.07} />
        )),
      )}

      {COLORS.map((c) => (
        <polygon key={c} points={TRIANGLES[c]} fill={PALETTE[c].base} stroke={t.surface} strokeWidth="0.06" strokeLinejoin="round" />
      ))}

      {/* Home badge where the four triangles meet */}
      <g>
        <rect x="6.98" y="7.02" width="1.04" height="1.04" rx="0.3" fill="#000" opacity="0.14" />
        <rect x="6.98" y="6.96" width="1.04" height="1.04" rx="0.3" fill={t.yard} stroke={t.line} strokeWidth="0.05" />
        <path d="M 7.2 7.47 V 7.79 H 7.8 V 7.47" fill="#ecc878" />
        <path d="M 7.1 7.53 L 7.5 7.17 L 7.9 7.53" fill="none" stroke="#b39674" strokeWidth="0.09" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="7.42" y="7.56" width="0.16" height="0.23" rx="0.05" fill="#b39674" />
      </g>

      {arrows && COLORS.map((c) => <TurnArrow key={c} color={c} ink={t.arrow} />)}

      {arrows && CORNER_HOPS.map((h) => <CornerArrow key={String(h.to)} {...h} ink={t.arrow} />)}
    </svg>
  )
}
