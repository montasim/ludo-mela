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

function RimFill({ id, t }: { id: string; t: BoardTheme }) {
  if (t.rimStyle === 'grain') return <Grain id={id} fill={t.rim} mark={t.rimMark} />
  if (t.rimStyle === 'pinstripe') return <Pinstripe id={id} fill={t.rim} mark={t.rimMark} />
  return <Stripes id={id} fill={t.rim} stripe={t.rimMark} />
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
          {/* crisp highlight on the outer edge and the bead where the rim meets the board */}
          <rect x={-F + 0.04} y={-F + 0.04} width={TOTAL - 0.08} height={TOTAL - 0.08} rx={RADIUS - 0.04} fill="none" stroke="#ffffff" strokeOpacity="0.4" strokeWidth="0.06" />
          <rect x="-0.05" y="-0.05" width="15.1" height="15.1" rx={INNER + 0.05} fill="none" stroke={t.bead} strokeWidth="0.09" />
        </g>
      </svg>
      {children}
    </div>
  )
}
