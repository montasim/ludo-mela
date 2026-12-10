// Board rim: a raised edge in the board theme's material. Candy stripes (corners in the color of the
// yard beside them), wood grain, or a fine pinstripe, with an inlaid bead where the rim meets the board.
// Drawn in board units (the board is 15×15) so it lines up with the yards. Swap for your own art.
import type { ReactNode } from 'react'
import { COLORS, YARD_ORIGIN } from '#/game/board'
import { PALETTE } from './palette'
import { useBoardTheme, type BoardTheme } from './theme'

const F = 0.55 // rim thickness, in board cells
const TOTAL = 15 + F * 2
const INNER = 0.82 // board corner, matching the yards inside it
const RADIUS = INNER + F // rim corner, concentric with the board; the shadow uses the same rounding

function Stripes({ id, fill, stripe }: { id: string; fill: string; stripe: string }) {
  return (
    <pattern id={id} width="0.36" height="0.36" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="0.36" height="0.36" fill={fill} />
      <rect width="0.16" height="0.36" fill={stripe} opacity="0.3" />
    </pattern>
  )
}

/** Wood grain: long, gently wavy streaks; two tile sizes overlaid so the repeat isn't visible. */
function Grain({ id, fill, mark }: { id: string; fill: string; mark: string }) {
  return (
    <>
      <pattern id={`${id}-a`} width="4.7" height="0.46" patternUnits="userSpaceOnUse">
        <path d="M0 0.14 C1.2 0.04 2.6 0.26 4.7 0.14" fill="none" stroke={mark} strokeWidth="0.06" />
        <path d="M0 0.36 C1.6 0.42 3 0.28 4.7 0.36" fill="none" stroke={mark} strokeWidth="0.03" opacity="0.7" />
      </pattern>
      <pattern id={`${id}-b`} width="3.1" height="0.71" patternUnits="userSpaceOnUse">
        <path d="M0 0.3 C0.9 0.4 2 0.18 3.1 0.3" fill="none" stroke="#000000" strokeWidth="0.04" opacity="0.18" />
      </pattern>
      <pattern id={id} width={TOTAL} height={TOTAL} patternUnits="userSpaceOnUse" x={-F} y={-F}>
        <rect width={TOTAL} height={TOTAL} fill={fill} />
        <rect width={TOTAL} height={TOTAL} fill={`url(#${id}-a)`} />
        <rect width={TOTAL} height={TOTAL} fill={`url(#${id}-b)`} />
      </pattern>
    </>
  )
}

function Pinstripe({ id, fill, mark }: { id: string; fill: string; mark: string }) {
  return (
    <pattern id={id} width="0.22" height="0.22" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
      <rect width="0.22" height="0.22" fill={fill} />
      <rect width="0.05" height="0.22" fill={mark} />
    </pattern>
  )
}

/** Polished gold: bands of light and shadow running diagonally across the metal. */
function Gold({ id }: { id: string }) {
  const stops: [number, string][] = [[0, '#fbe7a1'], [0.18, '#d6a33c'], [0.4, '#fff0b8'], [0.58, '#b9832a'], [0.8, '#f2cd6d'], [1, '#a36f1b']]
  return (
    <linearGradient id={id} gradientUnits="userSpaceOnUse" x1={-F} y1={-F} x2={15 + F} y2={15 + F}>
      {stops.map(([o, c]) => <stop key={o} offset={o} stopColor={c} />)}
    </linearGradient>
  )
}

function RimFill({ id, t }: { id: string; t: BoardTheme }) {
  if (t.rimStyle === 'gold') return <Gold id={id} />
  if (t.rimStyle === 'bunting') return <linearGradient id={id}><stop stopColor={t.rim} /></linearGradient>
  if (t.rimStyle === 'grain' || t.rimStyle === 'rope') return <Grain id={id} fill={t.rim} mark={t.rimMark} />
  if (t.rimStyle === 'pinstripe') return <Pinstripe id={id} fill={t.rim} mark={t.rimMark} />
  return <Stripes id={id} fill={t.rim} stripe={t.rimMark} />
}

const MID = -F / 2 // the middle of the rim
const SPAN = 15 + F

/** Details on top of the rim: studs and corner jewels on gold, a twisted rope on driftwood. */
function RimDecor({ t }: { t: BoardTheme }) {
  if (t.rimStyle === 'gold') {
    const along = Array.from({ length: 9 }, (_, i) => 1.5 + i * 1.5).filter((v) => v !== 7.5)
    const studs = along.flatMap((v) => [[v, MID], [v, 15 - MID], [MID, v], [15 - MID, v]])
    const corners = [[0.05, 0.05], [14.95, 0.05], [0.05, 14.95], [14.95, 14.95]]
    return (
      <g>
        {studs.map(([x, y]) => (
          <circle key={`${x},${y}`} cx={x} cy={y} r="0.075" fill="#fff6cf" stroke={t.rimMark} strokeWidth="0.025" />
        ))}
        {/* a jewel at the middle of each side and in each corner */}
        {[[7.5, MID], [7.5, 15 - MID], [MID, 7.5], [15 - MID, 7.5], ...corners].map(([x, y]) => (
          <g key={`j${x},${y}`}>
            <rect x={x - 0.13} y={y - 0.13} width="0.26" height="0.26" transform={`rotate(45 ${x} ${y})`} fill="#c0283a" stroke="#fff1b8" strokeWidth="0.035" />
            <rect x={x - 0.05} y={y - 0.09} width="0.06" height="0.06" transform={`rotate(45 ${x} ${y})`} fill="#ff9aa6" />
          </g>
        ))}
      </g>
    )
  }
  if (t.rimStyle === 'bunting') {
    // Party flags strung along each side, hanging toward the board.
    const colors = ['#ff6b81', '#ffd166', '#7ae0d0', '#ffffff']
    const sides: ((u: number, v: number) => [number, number])[] = [
      (u, v) => [u, -F + v],
      (u, v) => [15 + F - v, u],
      (u, v) => [15 - u, 15 + F - v],
      (u, v) => [-F + v, 15 - u],
    ]
    const at = Array.from({ length: 24 }, (_, i) => 0.45 + i * 0.6)
    return (
      <g>
        <rect x={-F + 0.1} y={-F + 0.1} width={TOTAL - 0.2} height={TOTAL - 0.2} rx={RADIUS - 0.1} fill="none" stroke={t.bead} strokeWidth="0.03" />
        {sides.flatMap((map, k) =>
          at.map((u, i) => (
            <polygon key={`${k}-${i}`} points={[map(u - 0.24, 0.1), map(u + 0.24, 0.1), map(u, 0.45)].map((p) => p.join(',')).join(' ')} fill={colors[(i + k) % colors.length]} />
          )),
        )}
      </g>
    )
  }
  if (t.rimStyle === 'rope') {
    const rope = { x: MID, y: MID, width: SPAN, height: SPAN, rx: INNER - MID, fill: 'none' }
    return (
      <g>
        <rect {...rope} stroke="#dcc08e" strokeWidth="0.22" />
        <rect {...rope} stroke="#9b7748" strokeWidth="0.22" strokeDasharray="0.06 0.12" opacity="0.75" />
        <rect {...rope} stroke="#f6e7c4" strokeWidth="0.05" strokeDasharray="0.06 0.12" strokeDashoffset="0.09" transform="translate(0 -0.04)" />
      </g>
    )
  }
  return null
}

export function BoardFrame({ children }: { children: ReactNode }) {
  const t = useBoardTheme()
  return (
    <div
      className="relative w-full shadow-[0_22px_44px_-18px_rgba(46,31,22,0.5)]"
      style={{ padding: `${(F / TOTAL) * 100}%`, borderRadius: `${(RADIUS / TOTAL) * 100}%` }}
    >
      <svg viewBox={`${-F} ${-F} ${TOTAL} ${TOTAL}`} className="pointer-events-none absolute inset-0 size-full" aria-hidden>
        <defs>
          <clipPath id="rim-clip">
            <rect x={-F} y={-F} width={TOTAL} height={TOTAL} rx={RADIUS} />
          </clipPath>
          <linearGradient id="rim-bevel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.16" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.18" />
          </linearGradient>
          <RimFill id="rim-main" t={t} />
          {t.colorCorners && COLORS.map((c) => <Stripes key={c} id={`rim-${c}`} fill={PALETTE[c].base} stripe={PALETTE[c].dark} />)}
        </defs>
        <g clipPath="url(#rim-clip)">
          <rect x={-F} y={-F} width={TOTAL} height={TOTAL} fill="url(#rim-main)" />
          {t.colorCorners &&
            COLORS.map((c) => {
              const [r, col] = YARD_ORIGIN[c]
              // a corner block reaching out past the board edge; the board covers its inside
              return <rect key={c} x={col === 0 ? -F : col} y={r === 0 ? -F : r} width={6 + F} height={6 + F} fill={`url(#rim-${c})`} />
            })}
          <rect x={-F} y={-F} width={TOTAL} height={TOTAL} fill="url(#rim-bevel)" />
          <RimDecor t={t} />
          {/* crisp highlight on the outer edge and the bead where the rim meets the board */}
          <rect x={-F + 0.04} y={-F + 0.04} width={TOTAL - 0.08} height={TOTAL - 0.08} rx={RADIUS - 0.04} fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="0.06" />
          <rect x="-0.05" y="-0.05" width="15.1" height="15.1" rx={INNER + 0.05} fill="none" stroke={t.bead} strokeWidth="0.09" />
        </g>
      </svg>
      {children}
    </div>
  )
}
