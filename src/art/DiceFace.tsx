// Dice face in the chosen dice theme (Settings): a softly shaded cube face with a sheen along the
// top edge and pips sunk into it. Swap for your own artwork here.
import { useId } from 'react'
import { useDiceTheme, type DiceTheme } from './theme'

const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]],
}

/** `theme` shows a given theme instead of the chosen one (the Settings previews). */
export function DiceFace({ value, theme }: { value: number; theme?: DiceTheme }) {
  const chosen = useDiceTheme()
  const t = theme ?? chosen
  const id = 'd' + useId().replace(/[^a-zA-Z0-9]/g, '') // many dice share a page: each needs its own gradients
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <defs>
        <linearGradient id={`${id}f`} x1="0.15" y1="0" x2="0.85" y2="1">
          <stop offset="0" stopColor={t.face} />
          <stop offset="1" stopColor={t.shade} />
        </linearGradient>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity={t.gloss} />
          <stop offset="0.45" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}p`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={t.pipDeep} />
          <stop offset="1" stopColor={t.pip} />
        </linearGradient>
      </defs>
      <rect x="4" y="4" width="92" height="92" rx="22" fill={`url(#${id}f)`} stroke={t.edge} strokeWidth="3" />
      <rect x="8.5" y="8" width="83" height="83" rx="18" fill="none" stroke={`url(#${id}s)`} strokeWidth="3" />
      {PIPS[value]?.map(([x, y], i) => (
        <g key={i}>
          {/* light catching the lower lip of the hollow */}
          <circle cx={x} cy={y + 1.2} r="9.2" fill="#ffffff" opacity={t.gloss * 0.45} />
          <circle cx={x} cy={y} r="8.6" fill={`url(#${id}p)`} />
        </g>
      ))}
    </svg>
  )
}
