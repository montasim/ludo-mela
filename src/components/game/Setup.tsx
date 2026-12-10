import { GlobeIcon, PlayIcon, RoboticIcon, Settings01Icon, UserGroupIcon, UserIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link } from '@tanstack/react-router'
import { motion } from 'motion/react'
import { useState } from 'react'
import { Avatar } from '#/art/Avatar'
import { PALETTE } from '#/art/palette'
import { TokenArt } from '#/art/TokenArt'
import { Button } from '#/components/ui/button'
import { Switch } from '#/components/ui/switch'
import { updateRules, useRules } from '#/game/settings'
import { COLORS, SEATS, type Color } from '#/game/board'
import { HowToPlay } from './HowToPlay'
import type { Player } from '#/game/engine'

type Props = { onStart: (players: Player[]) => void; onResume?: () => void }

export function Setup({ onStart, onResume }: Props) {
  const [count, setCount] = useState<2 | 3 | 4>(4)
  // Only names the players typed; untouched seats are numbered by seat, so 2 players are always Player 1 and 2.
  const [typed, setTyped] = useState<Partial<Record<Color, string>>>({})
  // Seats the computer plays. Player 1 starts as a person; tap the icon beside a name to switch.
  const [cpu, setCpu] = useState<Partial<Record<Color, boolean>>>({})
  const seats = SEATS[count]
  const nameOf = (c: Color) => typed[c] ?? `${cpu[c] ? 'Bot' : 'Player'} ${seats.indexOf(c) + 1}`
  const people = seats.filter((c) => !cpu[c]).length
  const { arrows } = useRules()

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col items-center gap-5 px-5 py-7">
      <div className="flex items-end gap-1" aria-hidden>
        {COLORS.map((c, i) => (
          <motion.div
            key={c}
            className="h-14 w-12"
            initial={{ y: -60, opacity: 0 }}
            animate={{ y: [0, -10, 0], opacity: 1 }}
            transition={{ y: { duration: 1.6, repeat: Infinity, delay: i * 0.2 }, opacity: { delay: i * 0.1 } }}
          >
            <TokenArt color={c} />
          </motion.div>
        ))}
      </div>

      <div className="text-center">
        <h1 className="font-display text-5xl text-foreground [text-shadow:0_3px_0_#e4d0ad]">Ludo Mela</h1>
        <p className="mt-1 font-semibold text-muted-foreground">Roll, race and capture with friends</p>
      </div>

      {onResume && (
        <Button variant="chunky" size="lg" className="h-12 w-full text-base" onClick={onResume}>
          Continue last game
        </Button>
      )}

      <section className="game-panel relative mt-3 w-full px-5 pt-8 pb-5" aria-labelledby="players-heading">
        <h2 id="players-heading" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={UserGroupIcon} size={18} /> Players
        </h2>
        <div className="mb-4 grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Number of players">
          {([2, 3, 4] as const).map((n) => (
            <Button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              variant={count === n ? 'dark' : 'chunky'}
              className="h-12 font-display text-xl"
              onClick={() => setCount(n)}
            >
              {n}
            </Button>
          ))}
        </div>

        <ul className="space-y-2.5">
          {seats.map((c) => (
            <motion.li key={c} layout initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3">
              <span className="size-11 shrink-0 drop-shadow-[0_2px_0_rgba(0,0,0,0.12)]">
                <Avatar color={c} seat={seats.indexOf(c) + 1} />
              </span>
              <label className="sr-only" htmlFor={`name-${c}`}>
                {PALETTE[c].label} player name
              </label>
              <input
                id={`name-${c}`}
                value={nameOf(c)}
                maxLength={14}
                onChange={(e) => setTyped({ ...typed, [c]: e.target.value })}
                className="h-11 w-full rounded-2xl border-[3px] bg-white px-3 font-bold shadow-[inset_0_2px_0_rgba(46,31,22,0.05)] outline-none focus:bg-[#fffdf8]"
                style={{ borderColor: PALETTE[c].light, color: PALETTE[c].dark }}
              />
              <button
                type="button"
                role="switch"
                aria-checked={!!cpu[c]}
                aria-label={`${PALETTE[c].label} is played by the computer`}
                title={cpu[c] ? 'Computer plays this seat' : 'A person plays this seat'}
                onClick={() => setCpu({ ...cpu, [c]: !cpu[c] })}
                className="grid size-11 shrink-0 place-items-center rounded-2xl border-[3px] bg-white shadow-[0_3px_0_#e0caa5] transition-colors active:translate-y-[2px] active:shadow-[0_1px_0_#e0caa5]"
                style={cpu[c] ? { background: PALETTE[c].base, borderColor: PALETTE[c].base, color: PALETTE[c].ink } : { borderColor: PALETTE[c].light, color: PALETTE[c].dark }}
              >
                <HugeiconsIcon icon={cpu[c] ? RoboticIcon : UserIcon} size={20} />
              </button>
            </motion.li>
          ))}
        </ul>
        <p className="mt-2 text-center text-xs font-semibold text-muted-foreground">Tap the icon to let the computer play a seat.</p>

        <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl bg-secondary px-4 py-3">
          <label htmlFor="arrows" className="font-bold">
            Arrow shortcuts
            <span className="mt-0.5 block text-sm font-medium text-muted-foreground">Land on an arrow's tail to slide ahead and roll again.</span>
          </label>
          <Switch id="arrows" checked={arrows} onCheckedChange={(v) => updateRules({ arrows: v })} />
        </div>
      </section>

      <Button
        variant="play"
        size="game"
        className="mt-1 w-full"
        onClick={() => onStart(seats.map((c, i) => ({ color: c, name: nameOf(c).trim() || `Player ${i + 1}`, ...(cpu[c] && { cpu: true }) })))}
      >
        <HugeiconsIcon icon={PlayIcon} /> {people > 1 ? 'Play — pass the phone' : people === 1 ? 'Play vs computer' : 'Watch the computers'}
      </Button>

      <Button variant="chunky" size="lg" className="relative h-12 w-full text-base" disabled>
        <HugeiconsIcon icon={GlobeIcon} /> Play online
        <span className="ribbon absolute -top-3 right-3 px-2.5 py-0 text-xs">Soon</span>
      </Button>

      <div className="grid w-full grid-cols-2 gap-3">
        <HowToPlay />
        <Button variant="chunky" size="lg" className="h-12 text-base" asChild>
          <Link to="/settings">
            <HugeiconsIcon icon={Settings01Icon} /> Settings
          </Link>
        </Button>
      </div>
    </main>
  )
}
