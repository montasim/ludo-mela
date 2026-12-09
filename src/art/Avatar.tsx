// Placeholder player avatar. Swap for your own character illustrations here.
import type { Color } from '#/game/board'
import { PALETTE } from './palette'

/** `seat` is the player's number in turn order, 1–4. */
export function Avatar({ color, seat }: { color: Color; seat: number }) {
  const p = PALETTE[color]
  return (
    <svg viewBox="0 0 48 48" className="size-full" aria-hidden>
      <circle cx="24" cy="24" r="22" fill={p.light} stroke={p.base} strokeWidth="4" />
      <circle cx="24" cy="20" r="8" fill={p.base} />
      <path d="M10 40 C12 31 18 29 24 29 C30 29 36 31 38 40" fill={p.base} />
      <text x="24" y="24.5" textAnchor="middle" fontSize="12" fontWeight="800" fill={p.ink} fontFamily="inherit">
        {seat}
      </text>
    </svg>
  )
}
