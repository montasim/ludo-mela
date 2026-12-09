// Placeholder dice face. Swap for your own artwork here.
const PIPS: Record<number, [number, number][]> = {
  1: [[50, 50]],
  2: [[30, 30], [70, 70]],
  3: [[28, 28], [50, 50], [72, 72]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[28, 28], [72, 28], [50, 50], [28, 72], [72, 72]],
  6: [[30, 26], [70, 26], [30, 50], [70, 50], [30, 74], [70, 74]],
}

export function DiceFace({ value, pip = '#2e1f16' }: { value: number; pip?: string }) {
  return (
    <svg viewBox="0 0 100 100" className="size-full" aria-hidden>
      <rect x="4" y="4" width="92" height="92" rx="22" fill="#fff" stroke="#e9dcc6" strokeWidth="4" />
      {PIPS[value]?.map(([x, y], i) => <circle key={i} cx={x} cy={y} r="9" fill={pip} />)}
    </svg>
  )
}
