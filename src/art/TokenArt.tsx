// Placeholder pawn illustration, tinted per player. Swap for your own SVG artwork here.
import type { Color } from '#/game/board'
import { PALETTE } from './palette'

export function TokenArt({ color }: { color: Color }) {
  const p = PALETTE[color]
  return (
    <svg viewBox="0 0 40 48" className="size-full drop-shadow-[0_2px_2px_rgba(0,0,0,0.35)]" aria-hidden>
      <ellipse cx="20" cy="42" rx="14" ry="5" fill={p.dark} />
      <path d="M8 40 C8 30 14 26 16 22 L24 22 C26 26 32 30 32 40 Z" fill={p.base} stroke={p.dark} strokeWidth="2" />
      <circle cx="20" cy="15" r="10" fill={p.base} stroke={p.dark} strokeWidth="2" />
      <circle cx="16.5" cy="11.5" r="3.2" fill="#fff" opacity="0.7" />
    </svg>
  )
}
