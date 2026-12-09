import { ChampionIcon, DiceIcon, Home01Icon, PauseIcon, PlayIcon, Refresh01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '#/art/Avatar'
import { PALETTE } from '#/art/palette'
import { Button } from '#/components/ui/button'
import { cn } from 'cn'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { sfx } from '#/art/sounds'
import { COLORS, FINISH, YARD, type Color } from '#/game/board'
import { legalMoves, move, newGame, roll, timeOut, type GameState } from '#/game/engine'
import { useRules } from '#/game/settings'
import { Board, STEP, moveDuration } from './Board'
import { Dice } from './Dice'
import { HowToPlay } from './HowToPlay'
import { PlayerPanel } from './PlayerPanel'
import { Tour, tourPending } from './Tour'
import { SoundButton } from './SoundControls'

const ROLL_MS = 650
const PAUSE_MS = 900
/** Seconds a player has to roll, and again to move. */
const TURN_SECONDS = 40

type Props = { state: GameState; onChange: (s: GameState) => void; onExit: () => void }

export function Game({ state, onChange, onExit }: Props) {
  const [rolling, setRolling] = useState(false)
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [paused, setPaused] = useState(false)
  const [touring, setTouring] = useState(() => state.seq === 0 && tourPending())
  const halted = paused || touring
  const legal = rolling || busy || halted ? [] : legalMoves(state)
  const current = state.players[state.turn]
  const rules = useRules()

  // The Settings switch applies to the game in progress too (and to games saved before it existed).
  useEffect(() => {
    if (state.rules?.arrows !== rules.arrows) onChange({ ...state, rules })
  }, [rules, state.rules?.arrows]) // eslint-disable-line react-hooks/exhaustive-deps

  const wait = (ms: number) => {
    setBusy(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setBusy(false), ms)
  }

  const doRoll = () => {
    if (rolling || busy || halted || state.phase !== 'roll') return
    clearTimeout(bonusTimer.current)
    setBonus(null)
    setRolling(true)
    sfx.roll()
    setTimeout(() => {
      const value = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 6)
      const next = roll(state, value)
      setRolling(false)
      if (value === 6 && next.turn === state.turn) sfx.six()
      if (next.turn !== state.turn) {
        sfx.noMove()
        wait(PAUSE_MS) // let everyone see the roll before the turn passes
      }
      onChange(next)
    }, ROLL_MS)
  }

  const pick = (token: number) => {
    if (busy || rolling || halted || !legalMoves(state).includes(token)) return
    const next = move(state, token)
    const m = next.lastMove!
    const steps = m.from === YARD ? 1 : m.to - m.from
    const arrive = steps * STEP
    sfx.walk(steps, STEP)
    if (m.captured.length) sfx.capture(arrive)
    if (next.phase === 'over') sfx.win(arrive)
    else if (m.to === FINISH) sfx.home(arrive)
    const done = moveDuration(m) * 1000
    wait(done + 150)
    // Same player rolls again: say why, once the move has finished.
    if (next.phase === 'roll' && next.turn === state.turn) {
      const reason = m.captured.length
        ? 'You captured a token'
        : m.to === FINISH
          ? 'A token made it home'
          : m.shortcut
            ? 'Arrow shortcut!'
            : 'You rolled a 6'
      showBonus({ id: next.seq, color: current.color, reason }, done)
    }
    onChange(next)
  }

  const [bonus, setBonus] = useState<{ id: number; color: Color; reason: string } | null>(null)
  const bonusTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const showBonus = (b: NonNullable<typeof bonus>, delay: number) => {
    clearTimeout(bonusTimer.current)
    bonusTimer.current = setTimeout(() => {
      setBonus(b)
      bonusTimer.current = setTimeout(() => setBonus(null), 1500)
    }, delay)
  }
  useEffect(() => () => clearTimeout(bonusTimer.current), [])

  // Auto-move when every legal choice leads to the same result (e.g. one movable token).
  useEffect(() => {
    if (busy || rolling || halted || state.phase !== 'move') return
    const moves = legalMoves(state)
    const spots = new Set(moves.map((i) => state.tokens[current.color][i]))
    if (spots.size !== 1) return
    const id = setTimeout(() => pick(moves[0]), 450)
    return () => clearTimeout(id)
  }, [state.seq, busy, rolling, halted]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(timer.current), [])

  // Turn timer: each roll and each move gets TURN_SECONDS. The clock stops while the game is paused
  // or a token is moving; when it runs out the turn goes to the next player. It only starts once
  // someone has rolled: a fresh game (seq 0, nothing played yet) waits as long as the players like.
  const [left, setLeft] = useState(TURN_SECONDS)
  const started = state.seq > 0
  const ticking = started && state.phase !== 'over' && !halted && !busy && !rolling
  useEffect(() => setLeft(TURN_SECONDS), [state.seq])
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(id)
  }, [ticking, state.seq])
  useEffect(() => {
    if (left > 0 || !ticking) return
    sfx.noMove()
    wait(PAUSE_MS)
    onChange(timeOut(state))
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pause by itself when the player switches apps or locks the phone.
  useEffect(() => {
    const onHide = () => document.hidden && setPaused(true)
    document.addEventListener('visibilitychange', onHide)
    return () => document.removeEventListener('visibilitychange', onHide)
  }, [])

  // Soft ping when the turn passes, once the move animation or "no moves" pause is done.
  const prevTurn = useRef(state.turn)
  useEffect(() => {
    if (prevTurn.current === state.turn) return
    prevTurn.current = state.turn
    if (state.phase === 'over') return
    const id = setTimeout(sfx.turn, state.lastMove ? moveDuration(state.lastMove) * 1000 + 100 : PAUSE_MS)
    return () => clearTimeout(id)
  }, [state.turn]) // eslint-disable-line react-hooks/exhaustive-deps

  // Show each notice briefly.
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null)
  useEffect(() => {
    if (!state.notice) return
    setToast({ id: state.seq, text: state.notice })
    const id = setTimeout(() => setToast(null), 1800)
    return () => clearTimeout(id)
  }, [state.seq]) // eslint-disable-line react-hooks/exhaustive-deps

  const dice =
    state.phase === 'over' ? null : (
      <Dice
        key={current.color}
        value={state.dice}
        rolling={rolling}
        canRoll={state.phase === 'roll' && !busy && !rolling && !halted}
        onRoll={doRoll}
        label={current.name}
      />
    )

  /** Top row: the two top yards; bottom row: the two bottom yards, each on its own side of the board. */
  const rows: Color[][] = [[COLORS[0], COLORS[1]], [COLORS[3], COLORS[2]]]

  const hint = rolling ? 'Rolling…' : state.phase === 'roll' ? 'Tap the dice' : state.phase === 'move' ? 'Pick a token' : ''

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[860px] flex-col gap-3 px-3 py-3">
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Button data-tour="pause" variant="chunky" size="round" onClick={() => setPaused(true)} aria-label="Pause game">
          <HugeiconsIcon icon={PauseIcon} />
        </Button>
        <h1 className="text-center font-display text-2xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">Ludo Mela</h1>
        <div className="flex justify-end gap-2">
          <HowToPlay compact />
          <SoundButton />
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center gap-2 pb-2">
        {/* Board as big as the screen allows: full width on phones, capped by height on wide screens. */}
        <div className="mx-auto flex w-full max-w-[calc(100dvh-14rem)] flex-col gap-2">
          {rows.map((row, r) => (
            <div key={r} className={cn('grid grid-cols-2 gap-2 px-1', r === 1 && 'order-last')}>
              {row.map((c, k) => {
                const seat = state.players.findIndex((p) => p.color === c)
                if (seat < 0) return <div key={c} className="h-12" />
                const isTurn = c === current.color && state.phase !== 'over'
                return (
                  <PlayerPanel
                    key={c}
                    color={c}
                    name={state.players[seat].name}
                    seat={seat + 1}
                    place={state.winners.indexOf(c) + 1 || null}
                    isTurn={isTurn}
                    side={k === 0 ? 'left' : 'right'}
                    dice={isTurn ? dice : null}
                    hint={hint}
                    clock={started ? left / TURN_SECONDS : null}
                  />
                )
              })}
            </div>
          ))}
          <div className="relative">
          <Board state={state} movable={legal} onPick={pick} />
          <AnimatePresence>
            {toast && (
              <motion.div
                key={toast.id}
                initial={{ opacity: 0, y: 10, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="pointer-events-none absolute inset-x-0 top-1/2 z-50 mx-auto w-fit max-w-[85%] -translate-y-1/2 rounded-full bg-foreground/90 px-4 py-2 text-center text-sm font-semibold text-white shadow-lg"
              >
                {toast.text}
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {bonus && (
              <motion.div
                key={bonus.id}
                role="status"
                initial={{ opacity: 0, scale: 0.4, rotate: -8 }}
                animate={{ opacity: 1, scale: 1, rotate: 0 }}
                exit={{ opacity: 0, scale: 1.15 }}
                transition={{ type: 'spring', stiffness: 380, damping: 18 }}
                className="pointer-events-none absolute inset-x-0 top-1/2 z-50 mx-auto -mt-12 w-fit rounded-3xl border-4 border-white px-6 py-3 text-center shadow-[0_16px_40px_-12px_rgba(46,31,22,0.5)]"
                style={{ background: PALETTE[bonus.color].base, color: PALETTE[bonus.color].ink }}
              >
                <div className="flex items-center justify-center gap-2 font-display text-3xl">
                  <HugeiconsIcon icon={DiceIcon} size={30} /> Roll again!
                </div>
                <div className="text-sm font-bold opacity-95">{bonus.reason}</div>
              </motion.div>
            )}
          </AnimatePresence>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {state.phase !== 'over' && `${current.name}: ${hint}`}
          {started && left <= 10 && ' 10 seconds left'}
        </p>
      </div>

      {touring && <Tour color={current.color} arrows={!!state.rules?.arrows} onClose={() => setTouring(false)} />}
      <PauseDialog
        open={paused && state.phase !== 'over'}
        onResume={() => setPaused(false)}
        onRestart={() => {
          if (!confirm('Restart this game from the beginning?')) return
          onChange(newGame(state.players, rules))
          setPaused(false)
        }}
        onExit={onExit}
      />
      <WinnerDialog state={state} onAgain={() => onChange(newGame(state.players, rules))} onExit={onExit} />
    </main>
  )
}

type PauseProps = { open: boolean; onResume: () => void; onRestart: () => void; onExit: () => void }

/** Pause menu. The game is saved after every move, so leaving here keeps it for "Continue last game". */
function PauseDialog({ open, onResume, onRestart, onExit }: PauseProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onResume()}>
      <DialogContent
        className="game-panel max-w-[calc(100%-1.5rem)] overflow-visible rounded-[1.75rem] border-[3px] border-[#f0e3cc] px-6 pt-10 pb-6 sm:max-w-xs"
        showCloseButton={false}
      >
        <DialogHeader className="items-center text-center">
          <DialogTitle className="ribbon absolute -top-4 left-1/2 -translate-x-1/2 text-lg">
            <HugeiconsIcon icon={PauseIcon} size={18} /> Paused
          </DialogTitle>
          <DialogDescription className="font-semibold">Your game is saved. Come back any time and pick up where you left off.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Button variant="play" size="game" onClick={onResume} autoFocus>
            <HugeiconsIcon icon={PlayIcon} /> Resume
          </Button>
          <div className="grid grid-cols-2 gap-3">
            <Button variant="chunky" size="lg" className="h-12 text-base" onClick={onRestart}>
              <HugeiconsIcon icon={Refresh01Icon} /> Restart
            </Button>
            <Button variant="chunky" size="lg" className="h-12 text-base" onClick={onExit}>
              <HugeiconsIcon icon={Home01Icon} /> Home
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function WinnerDialog({ state, onAgain, onExit }: { state: GameState; onAgain: () => void; onExit: () => void }) {
  const open = state.phase === 'over'
  const name = (c: Color) => state.players.find((p) => p.color === c)?.name ?? c
  return (
    <Dialog open={open}>
      <DialogContent className="game-panel max-w-[calc(100%-1.5rem)] overflow-hidden rounded-[1.75rem] border-[3px] border-[#f0e3cc] sm:max-w-sm" showCloseButton={false}>
        {open && <Confetti />}
        <DialogHeader className="items-center text-center">
          <motion.div initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: 'spring', delay: 0.2 }}>
            <HugeiconsIcon icon={ChampionIcon} size={56} className="text-gold" />
          </motion.div>
          <DialogTitle className="font-display text-2xl">{open && `${name(state.winners[0])} wins!`}</DialogTitle>
          <DialogDescription>Final standings</DialogDescription>
        </DialogHeader>
        <ol className="space-y-2">
          {state.winners.map((c, i) => (
            <motion.li
              key={c}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.3 + i * 0.12 }}
              className="flex items-center gap-3 rounded-2xl border-2 border-white/60 px-3 py-2 shadow-[0_3px_0_rgba(46,31,22,0.08)]"
              style={{ background: PALETTE[c].light }}
            >
              <span className="w-5 font-display text-lg">{i + 1}</span>
              <span className="size-8">
                <Avatar color={c} seat={state.players.findIndex((p) => p.color === c) + 1} />
              </span>
              <span className="font-semibold">{name(c)}</span>
            </motion.li>
          ))}
        </ol>
        <DialogFooter className="gap-2 sm:justify-center">
          <Button variant="chunky" size="lg" className="h-12" onClick={onExit}>
            Home
          </Button>
          <Button variant="play" size="lg" className="h-12 text-lg" onClick={onAgain}>
            Play again
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function Confetti() {
  const colors = Object.values(PALETTE).map((p) => p.base)
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {Array.from({ length: 28 }, (_, i) => (
        <motion.span
          key={i}
          className="absolute top-0 block size-2 rounded-sm"
          style={{ left: `${(i * 37) % 100}%`, background: colors[i % 4] }}
          initial={{ y: -20, rotate: 0, opacity: 1 }}
          animate={{ y: 420, rotate: 360 + i * 40, opacity: 0 }}
          transition={{ duration: 1.8 + (i % 5) * 0.3, delay: (i % 7) * 0.1, ease: 'easeIn' }}
        />
      ))}
    </div>
  )
}
