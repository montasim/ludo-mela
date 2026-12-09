// Placeholder board rim: a thin raised edge with diagonal candy stripes. Each corner section takes
// the color of the yard beside it; the middle of each side (the arm ends) is cream.
// Drawn in board units (the board is 15×15) so it lines up with the yards. Swap for your own art.
import type { ReactNode } from 'react'
import { COLORS, YARD_ORIGIN } from '#/game/board'
import { PALETTE } from './palette'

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

export function BoardFrame({ children }: { children: ReactNode }) {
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
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.12" />
            <stop offset="0.5" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.14" />
          </linearGradient>
          <Stripes id="rim-cream" fill="#f1e5d0" stripe="#c9b38f" />
          {COLORS.map((c) => (
            <Stripes key={c} id={`rim-${c}`} fill={PALETTE[c].base} stripe={PALETTE[c].dark} />
          ))}
        </defs>
        <g clipPath="url(#rim-clip)">
          <rect x={-F} y={-F} width={TOTAL} height={TOTAL} fill="url(#rim-cream)" />
          {COLORS.map((c) => {
            const [r, col] = YARD_ORIGIN[c]
            // a corner block reaching out past the board edge; the board covers its inside
            return <rect key={c} x={col === 0 ? -F : col} y={r === 0 ? -F : r} width={6 + F} height={6 + F} fill={`url(#rim-${c})`} />
          })}
          <rect x={-F} y={-F} width={TOTAL} height={TOTAL} fill="url(#rim-bevel)" />
          {/* crisp highlight on the outer edge and a dark seam where the rim meets the board */}
          <rect x={-F + 0.04} y={-F + 0.04} width={TOTAL - 0.08} height={TOTAL - 0.08} rx={RADIUS - 0.04} fill="none" stroke="#ffffff" strokeOpacity="0.45" strokeWidth="0.06" />
          <rect x="-0.03" y="-0.03" width="15.06" height="15.06" rx={INNER + 0.03} fill="none" stroke="#000000" strokeOpacity="0.25" strokeWidth="0.06" />
        </g>
      </svg>
      {children}
    </div>
  )
}
