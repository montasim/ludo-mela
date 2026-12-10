import { RoboticIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion } from 'motion/react'
import type { ReactNode } from 'react'
import { Avatar } from '#/art/Avatar'
import { PALETTE } from '#/art/palette'
import type { Color } from '#/game/board'
import { cn } from 'cn'

const ORDINAL = ['', '1st', '2nd', '3rd', '4th']

type Props = {
  color: Color
  name: string
  seat: number
  /** Finishing place once all four tokens are home. */
  place: number | null
  isTurn: boolean
  /** The computer plays this seat: a small robot badge on the avatar. */
  cpu?: boolean
  /** Online: this player's app is closed or offline. */
  away?: boolean
  /** Which side of the screen: the avatar sits at the outer edge, the dice next to it. */
  side: 'left' | 'right'
  dice: ReactNode
  hint: string
  /** Rolled dice waiting to be used, under the hint. */
  bank?: ReactNode
  /** Share of the turn clock left, 0–1; null before the first roll. */
  clock: number | null
}

/** A player above or below the board: avatar with the turn clock as a ring, name, and the dice on their turn. */
export function PlayerPanel({ color, name, seat, place, isTurn, cpu, away, side, dice, hint, bank, clock }: Props) {
  const p = PALETTE[color]
  const low = clock !== null && clock <= 0.25
  const ring = isTurn ? (low ? '#d93f4c' : p.base) : '#e7d8bf'
  return (
    // On desktop the panel sits in a narrow column beside the board: name and hint wrap under the avatar and dice.
    <div className={cn('flex min-w-0 items-center gap-2 lg:flex-wrap', side === 'right' && 'flex-row-reverse text-right')}>
      <motion.div
        className={cn('relative size-12 shrink-0 rounded-full p-[3px] shadow-[0_3px_0_#e0caa5]', away && 'opacity-45 grayscale')}
        style={{ background: isTurn && clock !== null ? `conic-gradient(${ring} ${clock * 360}deg, #f1e5d0 0)` : ring }}
        animate={isTurn && low ? { scale: [1, 1.06, 1] } : { scale: 1 }}
        transition={isTurn && low ? { duration: 0.8, repeat: Infinity } : undefined}
      >
        <div className="size-full rounded-full bg-white p-[2px]">
          <Avatar color={color} seat={seat} />
        </div>
        {cpu && (
          <span
            className="absolute -right-1 -bottom-1 grid size-5 place-items-center rounded-full border-2 border-white shadow"
            style={{ background: p.base, color: p.ink }}
            title="Played by the computer"
          >
            <HugeiconsIcon icon={RoboticIcon} size={12} />
          </span>
        )}
      </motion.div>
      <AnimatePresence>
        {isTurn && dice && (
          <motion.div
            data-tour="dice"
            className="relative size-12 shrink-0 rounded-2xl border-[3px] bg-white p-1 shadow-[0_3px_0_#e0caa5]"
            style={{ borderColor: p.base }}
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            {dice}
          </motion.div>
        )}
      </AnimatePresence>
      <div className="min-w-0 lg:basis-full">
        <div className="truncate text-sm font-extrabold" style={{ color: p.dark }}>
          {name}
          {place && <span className="ml-1 rounded-full px-1.5 py-px text-xs text-white" style={{ background: p.base }}>{ORDINAL[place]}</span>}
        </div>
        {isTurn && hint && <div className="truncate text-xs leading-tight font-semibold text-muted-foreground">{hint}</div>}
        {away && !isTurn && <div className="text-xs leading-tight font-semibold text-muted-foreground">Offline</div>}
        {isTurn && bank && <div className={cn(side === 'right' && 'flex justify-end')}>{bank}</div>}
      </div>
    </div>
  )
}
