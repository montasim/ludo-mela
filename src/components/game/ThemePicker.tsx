import { DiceFace } from '#/art/DiceFace'
import { PALETTE } from '#/art/palette'
import { BOARD_THEMES, DICE_THEMES, updateTheme, useTheme, type BoardTheme } from '#/art/theme'
import { useId } from 'react'
import { cn } from '#/lib/utils'

/** A tiny board in the theme: its rim (with colored corners or wood grain), the inlaid bead, yards and track. */
function BoardSwatch({ t }: { t: BoardTheme }) {
  const id = 'b' + useId().replace(/[^a-zA-Z0-9]/g, '')
  const yard = (x: number, y: number, c: string) => (
    <g>
      <rect x={x} y={y} width="9" height="9" rx="2" fill={c} />
      <rect x={x + 2.2} y={y + 2.2} width="4.6" height="4.6" rx="1.1" fill={t.yard} />
    </g>
  )
  return (
    <svg viewBox="0 0 40 40" className="size-full" aria-hidden>
      <defs>
        <clipPath id={id}>
          <rect width="40" height="40" rx="8" />
        </clipPath>
        <linearGradient id={`${id}g`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#fbe7a1" />
          <stop offset="0.4" stopColor="#fff0b8" />
          <stop offset="0.6" stopColor="#b9832a" />
          <stop offset="1" stopColor="#f2cd6d" />
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id})`}>
        <rect width="40" height="40" fill={t.rimStyle === 'gold' ? `url(#${id}g)` : t.rim} />
        {t.rimStyle === 'bunting' &&
          [0, 1, 2, 3, 4, 5, 6].map((i) => (
            <g key={i} fill={['#ff6b81', '#ffd166', '#7ae0d0', '#ffffff'][i % 4]}>
              <polygon points={`${5 + i * 5},0.6 ${9 + i * 5},0.6 ${7 + i * 5},2.8`} />
              <polygon points={`${5 + i * 5},39.4 ${9 + i * 5},39.4 ${7 + i * 5},37.2`} />
              <polygon points={`0.6,${5 + i * 5} 0.6,${9 + i * 5} 2.8,${7 + i * 5}`} />
              <polygon points={`39.4,${5 + i * 5} 39.4,${9 + i * 5} 37.2,${7 + i * 5}`} />
            </g>
          ))}
        {t.rimStyle === 'rope' && <rect x="1.5" y="1.5" width="37" height="37" rx="7" fill="none" stroke="#e2c995" strokeWidth="1.3" strokeDasharray="0.8 0.8" />}
        {t.colorCorners && (
          <>
            <rect width="20" height="20" fill={PALETTE.red.base} />
            <rect x="20" width="20" height="20" fill={PALETTE.green.base} />
            <rect y="20" width="20" height="20" fill={PALETTE.blue.base} />
            <rect x="20" y="20" width="20" height="20" fill={PALETTE.yellow.base} />
            <rect x="16" width="8" height="40" fill={t.rim} />
            <rect y="16" width="40" height="8" fill={t.rim} />
          </>
        )}
        {t.rimStyle === 'grain' && (
          <path d="M0 1.4 C12 0.4 26 2.4 40 1.2 M0 38.6 C14 39.6 28 37.8 40 38.8 M1.3 0 C0.6 14 2.2 28 1.1 40 M38.7 0 C39.5 13 37.9 27 38.9 40" fill="none" stroke={t.rimMark} strokeWidth="0.9" />
        )}
        <rect x="3" y="3" width="34" height="34" rx="5" fill={t.surface} stroke={t.bead} strokeWidth="0.8" />
        <rect x="16.5" y="4" width="7" height="32" fill={t.square} stroke={t.line} strokeWidth="0.6" />
        <rect x="4" y="16.5" width="32" height="7" fill={t.square} stroke={t.line} strokeWidth="0.6" />
        {yard(4.5, 4.5, PALETTE.red.base)}
        {yard(26.5, 4.5, PALETTE.green.base)}
        {yard(4.5, 26.5, PALETTE.blue.base)}
        {yard(26.5, 26.5, PALETTE.yellow.base)}
        {t.starStyle === 'pearl' ? (
          <circle cx="20" cy="20" r="2.4" fill={t.star} stroke="#b9a990" strokeWidth="0.5" />
        ) : t.starStyle === 'gem' ? (
          <polygon points="17.6,19 18.9,17.4 21.1,17.4 22.4,19 20,22.8" fill={t.star} stroke="#9a6a16" strokeWidth="0.4" />
        ) : (
          <polygon points="20,16.8 21.1,19.2 23.6,19.4 21.7,21 22.2,23.4 20,22.2 17.8,23.4 18.3,21 16.4,19.4 18.9,19.2" fill={t.star} />
        )}
      </g>
    </svg>
  )
}

function Option({ label, selected, onSelect, children }: { label: string; selected: boolean; onSelect: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'grid min-w-0 justify-items-center gap-1 rounded-2xl px-0.5 py-1.5 text-[11px] font-bold transition-colors',
        selected ? 'bg-secondary text-foreground ring-2 ring-foreground' : 'text-muted-foreground hover:bg-secondary/60',
      )}
    >
      <span className="size-11">{children}</span>
      {label}
    </button>
  )
}

export function ThemePicker() {
  const theme = useTheme()
  return (
    <div className="grid gap-4">
      <div className="grid gap-2">
        <h3 id="board-theme" className="font-display text-lg leading-none">Board</h3>
        <div role="radiogroup" aria-labelledby="board-theme" className="grid grid-cols-5 gap-1">
          {Object.entries(BOARD_THEMES).map(([id, t]) => (
            <Option key={id} label={t.label} selected={theme.board === id} onSelect={() => updateTheme({ board: id as keyof typeof BOARD_THEMES })}>
              <BoardSwatch t={t} />
            </Option>
          ))}
        </div>
      </div>
      <div className="grid gap-2">
        <h3 id="dice-theme" className="font-display text-lg leading-none">Dice</h3>
        <div role="radiogroup" aria-labelledby="dice-theme" className="grid grid-cols-5 gap-1">
          {Object.entries(DICE_THEMES).map(([id, t]) => (
            <Option key={id} label={t.label} selected={theme.dice === id} onSelect={() => updateTheme({ dice: id as keyof typeof DICE_THEMES })}>
              <DiceFace value={5} theme={t} />
            </Option>
          ))}
        </div>
      </div>
    </div>
  )
}
