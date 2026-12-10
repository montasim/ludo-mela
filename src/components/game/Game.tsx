import { CrownIcon, DiceIcon, Home01Icon, PauseIcon, PlayIcon, Refresh01Icon, RoboticIcon, Share08Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '#/art/Avatar'
import { GOLD, PALETTE } from '#/art/palette'
import { Button } from '#/components/ui/button'
import { cn } from 'cn'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '#/components/ui/dialog'
import { sfx } from '#/art/sounds'
import { COLORS, FINISH, type Color } from '#/game/board'
import { canRollNow, chooseDie, diceFor, legalMoves, movableTokens, move, newGame, roll, timeOut, usableDice, type GameState } from '#/game/engine'
import { useRules } from '#/game/settings'
import { chooseMove } from '#/game/ai'
import { Board, STEP, moveDuration, slideStart, walkSteps } from './Board'
import { Dice } from './Dice'
import { DiceFace } from '#/art/DiceFace'
import { useBoardTheme } from '#/art/theme'
import { HowToPlay } from './HowToPlay'
import { PlayerPanel } from './PlayerPanel'
import { Tour, tourPending } from './Tour'
import { SettingsButton } from './SettingsButton'
import { Chat } from './Chat'
import type { ChatMessage } from '#/online/room'

const ROLL_MS = 650
const PAUSE_MS = 900
/** How long the computer "thinks" before each roll or move. */
const CPU_MS = 750
/** Seconds a player has to roll, and again to move. */
const TURN_SECONDS = 40
/** Online: how long a player has to be gone before the others are asked what to do (a locked phone blips). */
const AWAY_MS = 3000

/** An online game, seen from this phone. */
export type OnlineInfo = {
  /** Seats this phone plays: its own, plus the computer's seats if this phone runs the computer. */
  mine: Color[]
  /** The host restarts the game and starts rematches. */
  host: boolean
  /** Players whose app is closed or offline. */
  away: Color[]
  /** Seats the computer plays: bots, and offline players the others handed to the computer. */
  computer: Color[]
  /** Hand an offline player's seat to the computer. */
  onStandIn: (color: Color) => void
  /** Who paused the game for everyone (their name), or null while it runs. */
  pausedBy: string | null
  /** Pause the game for everyone, or resume it. */
  onPause: (on: boolean) => void
  /** This player's id, the room's chat, and sending a message. */
  uid: string
  chat: ChatMessage[]
  onChat: (text: string) => void
}

type Props = { state: GameState; onChange: (s: GameState) => void; onExit: () => void; online?: OnlineInfo }

export function Game({ state, onChange, onExit, online }: Props) {
  const [rolling, setRolling] = useState(false)
  const [busy, setBusy] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const [paused, setPaused] = useState(false)
  const boardTheme = useBoardTheme()
  const [touring, setTouring] = useState(() => !online && state.seq === 0 && tourPending())
  // Online, the game goes on for everyone else while this phone has its menu open.
  // Online, a pause stops every phone: clocks, the computer players and taps on the board.
  const halted = online ? !!online.pausedBy : paused || touring
  // Someone else resumed while this phone had the menu open: close it.
  const pausedOnline = !!online?.pausedBy
  useEffect(() => {
    if (online && !pausedOnline) setPaused(false)
  }, [pausedOnline]) // eslint-disable-line react-hooks/exhaustive-deps
  const current = state.players[state.turn]
  /** This phone makes the moves for the current player (always, in a pass-the-phone game). */
  const canControl = (online?.mine ?? COLORS).includes(current.color)
  /** The computer is playing this turn: taps on the dice and tokens are ignored. */
  const cpuTurn = (!!current.cpu || !!online?.computer.includes(current.color)) && state.phase !== 'over'
  const away = online?.away ?? []
  /** Online: the player whose turn it is has gone, and nobody has handed their seat to the computer. */
  const awayTurn = away.includes(current.color) && !cpuTurn && state.phase !== 'over'
  const [askAway, setAskAway] = useState(false)
  useEffect(() => {
    setAskAway(false)
    if (!awayTurn) return
    const t = setTimeout(() => setAskAway(true), AWAY_MS)
    return () => clearTimeout(t)
  }, [awayTurn, current.color])
  /** A person on this phone is playing this turn. */
  const humanTurn = canControl && !cpuTurn && state.phase !== 'over'
  const idle = rolling || busy || halted || !humanTurn
  /** Tokens any banked die can move, and the ones the selected die moves (those get landing ghosts). */
  const legal = idle ? [] : movableTokens(state)
  const ghosts = idle ? [] : legalMoves(state)
  const rules = useRules()

  // Every change made on this phone goes through here, so the reactions below know it was local.
  const localSeq = useRef(-1)
  const change = (next: GameState) => {
    localSeq.current = next.seq
    onChange(next)
  }

  // The Settings switch applies to the game in progress too (and to games saved before it existed).
  // Online, the room's rules hold for everyone.
  useEffect(() => {
    if (!online && state.rules?.arrows !== rules.arrows) onChange({ ...state, rules })
  }, [rules, state.rules?.arrows]) // eslint-disable-line react-hooks/exhaustive-deps

  const wait = (ms: number) => {
    setBusy(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setBusy(false), ms)
  }

  const doRoll = () => {
    if (rolling || busy || halted || !canRollNow(state)) return
    clearTimeout(bonusTimer.current)
    setBonus(null)
    setRolling(true)
    sfx.roll()
    setTimeout(() => {
      const value = 1 + (crypto.getRandomValues(new Uint32Array(1))[0] % 6)
      setRolling(false)
      change(roll(state, value))
    }, ROLL_MS)
  }

  /** `from` lets a die be picked and its token moved in one go. */
  const pick = (token: number, from: GameState = state) => {
    if (busy || rolling || halted || !legalMoves(from).includes(token)) return
    const next = move(from, token)
    // One change, one step: picking the die and moving count as a single move (online rules expect seq + 1).
    change(from === state ? next : { ...next, seq: state.seq + 1 })
  }
  const moveWith = (token: number, die: number) => pick(token, die === state.dice ? state : chooseDie(state, die))
  /** A tapped token that several dice could move: the player picks the die. */
  const [choosing, setChoosing] = useState<{ token: number; dice: number[] } | null>(null)
  useEffect(() => setChoosing(null), [state.seq])
  const tapToken = (token: number) => {
    if (busy || rolling || halted) return
    const dice = diceFor(state, token)
    if (dice.length > 1) setChoosing({ token, dice })
    else if (dice.length === 1) moveWith(token, dice[0])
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

  // Sounds, banners and pauses for each change, whether it was made on this phone or arrived from
  // another one in an online game. Declared before the effects that act, so they see `busy`.
  const seen = useRef(state)
  useEffect(() => {
    const prev = seen.current
    seen.current = state
    if (state.seq <= prev.seq) return // the same position again, or a new game
    const local = state.seq === localSeq.current
    if (local) localSeq.current = -1 // a later game reuses seq numbers
    const sameTurn = state.turn === prev.turn
    const m = state.lastMove
    if (state.notice?.endsWith('ran out of time')) {
      sfx.noMove()
      wait(PAUSE_MS)
    } else if (m && JSON.stringify(state.tokens) !== JSON.stringify(prev.tokens)) {
      const steps = walkSteps(m)
      const slide = slideStart(m)
      const arrive = moveDuration({ ...m, captured: [] })
      sfx.walk(steps, STEP)
      if (slide !== null) sfx.slide(slide, arrive - slide)
      if (m.captured.length) sfx.capture(arrive)
      if (state.phase === 'over') sfx.win(arrive)
      else if (m.to === FINISH) sfx.home(arrive)
      const done = moveDuration(m) * 1000
      wait(done + 150)
      // Same player rolls again (now, or whenever they like with dice still banked): say why, once the move has finished.
      if (sameTurn && (state.phase === 'roll' || (state.bonus ?? 0) > (prev.bonus ?? 0))) {
        const reason = m.captured.length ? 'Captured a token' : m.to === FINISH ? 'A token made it home' : m.shortcut ? 'Arrow shortcut!' : 'Bonus roll'
        showBonus({ id: state.seq, color: m.color, reason }, done)
      }
    } else if ((prev.phase === 'roll' || (state.bonus ?? 0) < (prev.bonus ?? 0)) && state.dice !== null) {
      // (A bonus roll can also be taken in the move phase, before the banked dice are used.)
      // A roll. One from another phone tumbles briefly here too.
      const tumble = local ? 0 : ROLL_MS
      if (!local) {
        sfx.roll()
        setRolling(true)
        setTimeout(() => setRolling(false), tumble)
      }
      if (state.dice === 6 && sameTurn && state.phase === 'roll')
        setTimeout(() => {
          sfx.six()
          showBonus({ id: state.seq, color: prev.players[prev.turn].color, reason: 'Rolled a 6' }, 0)
        }, tumble)
      if (!sameTurn) {
        setTimeout(sfx.noMove, tumble)
        wait(tumble + PAUSE_MS) // let everyone see the roll before the turn passes
      }
    }
  }, [state.seq]) // eslint-disable-line react-hooks/exhaustive-deps

  // Auto-move when every legal choice leads to the same result (e.g. one movable token).
  useEffect(() => {
    if (busy || rolling || halted || !humanTurn || state.phase !== 'move') return
    const moves = legalMoves(state)
    const spots = new Set(moves.map((i) => state.tokens[current.color][i]))
    // With different dice banked the player chooses the order, so don't move for them.
    // With a bonus roll to take, rolling first is a choice too.
    if (spots.size !== 1 || new Set(state.bank).size > 1 || (state.bonus ?? 0) > 0) return
    const id = setTimeout(() => pick(moves[0]), 450)
    return () => clearTimeout(id)
  }, [state.seq, busy, rolling, halted, humanTurn]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => () => clearTimeout(timer.current), [])

  // The computer's turn: roll, then make the best move it can see, with a short pause before each.
  useEffect(() => {
    if (!cpuTurn || !canControl || busy || rolling || halted) return
    const act =
      state.phase === 'roll'
        ? doRoll
        : () => {
            const { die, token } = chooseMove(state)
            moveWith(token, die)
          }
    const id = setTimeout(act, CPU_MS)
    return () => clearTimeout(id)
    // cpuTurn/canControl too: online, a seat can be handed to the computer (or this phone can start
    // running it) in the middle of a turn, with no move to wake this up.
  }, [state.seq, busy, rolling, halted, cpuTurn, canControl]) // eslint-disable-line react-hooks/exhaustive-deps

  // Turn timer: each roll and each move gets TURN_SECONDS. The clock stops while the game is paused
  // or a token is moving; when it runs out the turn goes to the next player. It only starts once
  // someone has rolled: a fresh game (seq 0, nothing played yet) waits as long as the players like.
  // Online, each phone skips its own turns. A player who went offline isn't skipped: the game waits
  // for them, and the others can hand their seat to the computer.
  const [left, setLeft] = useState(TURN_SECONDS)
  const started = state.seq > 0
  const ticking = started && state.phase !== 'over' && !halted && !busy && !rolling && !cpuTurn && !awayTurn
  useEffect(() => setLeft(TURN_SECONDS), [state.seq])
  useEffect(() => {
    if (!ticking) return
    const id = setInterval(() => setLeft((l) => Math.max(0, l - 1)), 1000)
    return () => clearInterval(id)
  }, [ticking, state.seq])
  useEffect(() => {
    if (!ticking) return
    if (left <= 0 && canControl) change(timeOut(state))
  }, [left]) // eslint-disable-line react-hooks/exhaustive-deps

  // Pause by itself when the player switches apps or locks the phone (not online: the game goes on).
  useEffect(() => {
    if (online) return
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
        value={state.lastRoll ?? state.dice}
        rolling={rolling}
        canRoll={canRollNow(state) && !busy && !rolling && !halted && humanTurn}
        onRoll={doRoll}
        label={current.name}
      />
    )

  /** Top row: the two top yards; bottom row: the two bottom yards, each on its own side of the board. */
  const rows: Color[][] = [[COLORS[0], COLORS[1]], [COLORS[3], COLORS[2]]]

  const bank = state.phase === 'over' ? [] : (state.bank ?? [])
  const usable = rolling || busy || halted || !humanTurn ? [] : usableDice(state)
  const hint = rolling
    ? 'Rolling…'
    : cpuTurn
      ? 'Thinking…'
    : !canControl
      ? away.includes(current.color) ? 'Offline…' : 'Their turn'
    : state.phase === 'roll'
      ? bank.length ? 'Roll again' : 'Tap the dice'
      : state.phase === 'move'
        ? (state.bonus ?? 0) > 0 ? 'Roll bonus or move' : 'Pick a token'
        : ''

  /** Dice rolled but not used yet; in the move phase tap one to move with it. */
  let chose = false
  const banked = bank.length > 0 && (
    <div className="mt-0.5 flex gap-1" role="group" aria-label="Your dice">
      {bank.map((d, i) => {
        const selected = !chose && state.phase === 'move' && d === state.dice
        if (selected) chose = true
        const can = usable.includes(d) && !selected
        return (
          <motion.button
            key={i}
            type="button"
            disabled={!can}
            onClick={() => change(chooseDie(state, d))}
            aria-label={selected ? `Moving with the ${d}` : `Use the ${d}`}
            aria-pressed={selected}
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            className={cn('size-6 rounded-md disabled:cursor-default', state.phase === 'move' && !selected && !usable.includes(d) && 'opacity-40')}
            style={selected ? { outline: `3px solid ${PALETTE[current.color].base}`, outlineOffset: 1 } : undefined}
          >
            <DiceFace value={d} />
          </motion.button>
        )
      })}
    </div>
  )

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-[860px] lg:max-w-[calc(100dvh+16rem)] flex-col gap-3 py-3 sm:px-3 [@media(max-height:620px)]:gap-1 [@media(max-height:620px)]:py-1">
      {/* the board theme can bring its own backdrop for the game screen */}
      {boardTheme.page && <div aria-hidden className="pointer-events-none fixed inset-0 -z-10" style={{ background: boardTheme.page }} />}
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2 px-2 sm:px-0">
        <div className="flex gap-2">
          <Button
            data-tour="pause"
            variant="chunky"
            size="round"
            onClick={() => {
              setPaused(true)
              online?.onPause(true)
            }}
            aria-label="Pause game"
          >
            <HugeiconsIcon icon={PauseIcon} />
          </Button>
          {online && <Chat messages={online.chat} me={online.uid} players={state.players} onSend={online.onChat} />}
        </div>
        <h1 className="text-center font-display text-2xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">Ludo Mela</h1>
        <div className="flex justify-end gap-2">
          <HowToPlay />
          <SettingsButton />
        </div>
      </header>

      <div className="flex flex-1 flex-col justify-center gap-2 pb-2 [@media(max-height:620px)]:pb-0">
        {/* Board as big as the screen allows: always full width on phones (even short ones like the iPhone SE,
            where the page scrolls a little), capped by height on wider screens. On desktop the players move to the
            board's corners, so the board can take nearly the whole height. */}
        <div className="mx-auto flex w-full flex-col gap-2 sm:max-w-[calc(100dvh-14rem)] lg:grid lg:w-auto lg:max-w-none lg:grid-cols-[8.5rem_auto_8.5rem] lg:grid-rows-2 lg:gap-x-4 lg:gap-y-0">
          {rows.map((row, r) => (
            // The panel whose turn it is takes the free width (it also shows the dice); the other keeps what it needs.
            <div key={r} className={cn('flex justify-between gap-2 px-2 sm:px-1 lg:contents', r === 1 && 'order-last')}>
              {row.map((c, k) => {
                const seat = state.players.findIndex((p) => p.color === c)
                if (seat < 0) return <div key={c} className="h-12 lg:hidden" />
                const isTurn = c === current.color && state.phase !== 'over'
                return (
                  <div key={c} className={cn('min-w-0 lg:max-w-none', isTurn ? 'flex-1' : 'max-w-[45%]', k === 1 && 'flex justify-end lg:col-start-3', k === 0 && 'lg:col-start-1', r === 0 ? 'lg:row-start-1 lg:self-start' : 'lg:row-start-2 lg:self-end')}>
                  <PlayerPanel
                    color={c}
                    name={state.players[seat].name}
                    seat={seat + 1}
                    place={state.winners.indexOf(c) + 1 || null}
                    isTurn={isTurn}
                    cpu={!!state.players[seat].cpu || !!online?.computer.includes(c)}
                    away={away.includes(c)}
                    side={k === 0 ? 'left' : 'right'}
                    dice={isTurn ? dice : null}
                    hint={hint}
                    bank={isTurn ? banked : null}
                    clock={started && !cpuTurn && !awayTurn ? left / TURN_SECONDS : null}
                  />
                  </div>
                )
              })}
            </div>
          ))}
          <div className="relative lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:w-[min(calc(100dvh-6rem),calc(100vw-21rem))]">
          <Board state={state} movable={legal} onPick={tapToken} ghosts={ghosts} onGhost={(t) => pick(t)} />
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
            {online?.pausedBy && !paused && state.phase !== 'over' && (
              <motion.div
                key="paused"
                role="alertdialog"
                aria-labelledby="paused-title"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="game-panel absolute inset-x-0 top-1/2 z-50 mx-auto grid w-[min(85%,20rem)] -translate-y-1/2 gap-3 px-5 py-4 text-center"
              >
                <span className="mx-auto grid size-12 place-items-center rounded-full bg-secondary text-foreground">
                  <HugeiconsIcon icon={PauseIcon} size={24} />
                </span>
                <div>
                  <p id="paused-title" className="font-display text-xl">
                    {online.pausedBy} paused the game
                  </p>
                  <p className="text-sm font-semibold text-muted-foreground">The clocks are stopped for everyone.</p>
                </div>
                <Button variant="play" size="lg" className="h-12 text-base" onClick={() => online.onPause(false)}>
                  <HugeiconsIcon icon={PlayIcon} /> Resume
                </Button>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {choosing && (
              <motion.div
                key="choose"
                role="dialog"
                aria-labelledby="choose-title"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="game-panel absolute inset-x-0 top-1/2 z-50 mx-auto grid w-fit -translate-y-1/2 gap-3 px-5 py-4 text-center"
              >
                <p id="choose-title" className="font-display text-xl" style={{ color: PALETTE[current.color].dark }}>
                  Move with which dice?
                </p>
                <div className="flex justify-center gap-3">
                  {choosing.dice.map((d) => (
                    <motion.button
                      key={d}
                      type="button"
                      onClick={() => moveWith(choosing.token, d)}
                      aria-label={`Move ${d}`}
                      whileTap={{ scale: 0.9 }}
                      className="size-14 rounded-[22%] shadow-[0_4px_0_#e0caa5]"
                    >
                      <DiceFace value={d} />
                    </motion.button>
                  ))}
                </div>
                <button type="button" onClick={() => setChoosing(null)} className="text-sm font-bold text-muted-foreground underline-offset-4 hover:underline">
                  Cancel
                </button>
              </motion.div>
            )}
          </AnimatePresence>
          <AnimatePresence>
            {askAway && online && !halted && (
              <motion.div
                key="away"
                role="alertdialog"
                aria-labelledby="away-title"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                className="game-panel absolute inset-x-0 top-1/2 z-50 mx-auto grid w-[min(85%,20rem)] -translate-y-1/2 gap-3 px-5 py-4 text-center"
              >
                <div className="mx-auto size-12 opacity-60 grayscale">
                  <Avatar color={current.color} seat={state.turn + 1} />
                </div>
                <div>
                  <p id="away-title" className="font-display text-xl" style={{ color: PALETTE[current.color].dark }}>
                    {current.name} went offline
                  </p>
                  <p className="text-sm font-semibold text-muted-foreground">The game waits for them to come back.</p>
                </div>
                <Button variant="play" size="lg" className="h-12 text-base" onClick={() => online.onStandIn(current.color)}>
                  <HugeiconsIcon icon={RoboticIcon} /> Let the computer play
                </Button>
                <p className="text-xs font-semibold text-muted-foreground">They take their seat back when they return.</p>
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
          {started && humanTurn && left <= 10 && left > 0 && ' 10 seconds left'}
        </p>
      </div>

      {touring && <Tour color={current.color} arrows={!!state.rules?.arrows} onClose={() => setTouring(false)} />}
      <PauseDialog
        open={paused && state.phase !== 'over'}
        online={!!online}
        onResume={() => {
          setPaused(false)
          online?.onPause(false)
        }}
        onRestart={
          online && !online.host
            ? undefined
            : () => {
                if (!confirm(`Restart this game from the beginning${online ? ' for everyone' : ''}?`)) return
                change(newGame(state.players, state.rules ?? rules))
                setPaused(false)
                online?.onPause(false)
              }
        }
        onExit={onExit}
      />
      <WinnerDialog
        state={state}
        onAgain={online && !online.host ? undefined : () => change(newGame(state.players, state.rules ?? rules))}
        onExit={onExit}
      />
    </main>
  )
}

type PauseProps = { open: boolean; online: boolean; onResume: () => void; onRestart?: () => void; onExit: () => void }

/**
 * Pause menu. The game is saved after every move, so leaving here keeps it for "Continue last game".
 * Online it's just a menu: the game goes on, and only the host can restart it.
 */
function PauseDialog({ open, online, onResume, onRestart, onExit }: PauseProps) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onResume()}>
      <DialogContent
        className="game-panel max-w-[calc(100%-1.5rem)] overflow-visible rounded-[1.75rem] border-[3px] border-[#f0e3cc] px-6 pt-10 pb-6 sm:max-w-xs"
        showCloseButton={false}
      >
        <DialogHeader className="items-center text-center">
          <DialogTitle className="ribbon absolute -top-4 left-1/2 -translate-x-1/2 text-lg">
            <HugeiconsIcon icon={PauseIcon} size={18} /> {online ? 'Menu' : 'Paused'}
          </DialogTitle>
          <DialogDescription className="font-semibold">
            {online
              ? 'The game is paused for everyone until someone resumes. You can leave: your seat waits, and Back to your online game on the home screen brings you back.'
              : 'Your game is saved. Come back any time and pick up where you left off.'}
          </DialogDescription>
        </DialogHeader>
        <div className="grid gap-3">
          <Button variant="play" size="game" onClick={onResume} autoFocus>
            <HugeiconsIcon icon={PlayIcon} /> Resume
          </Button>
          <div className={cn('grid gap-3', onRestart && 'grid-cols-2')}>
            {onRestart && (
              <Button variant="chunky" size="lg" className="h-12 text-base" onClick={onRestart}>
                <HugeiconsIcon icon={Refresh01Icon} /> Restart
              </Button>
            )}
            <Button variant="chunky" size="lg" className="h-12 text-base" onClick={onExit}>
              <HugeiconsIcon icon={Home01Icon} /> Home
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

const PLACE = ['1st', '2nd', '3rd', '4th']
const STAR = 'M12 1.5l3.1 6.6 7.2.9-5.3 5 1.4 7.1L12 17.6l-6.4 3.5 1.4-7.1-5.3-5 7.2-.9z'

/** Gold star with a soft highlight, for the three stars over the winner ribbon. */
function GoldStar({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <path d={STAR} fill="#f7c545" stroke="#c98c12" strokeWidth="1.4" strokeLinejoin="round" />
      <path d="M12 5.2l1.9 4 3.9.5" fill="none" stroke="#fff3c4" strokeWidth="1.3" strokeLinecap="round" />
    </svg>
  )
}

/** `onAgain` is left out online for everyone but the host, who starts the rematch. */
function WinnerDialog({ state, onAgain, onExit }: { state: GameState; onAgain?: () => void; onExit: () => void }) {
  const open = state.phase === 'over'
  const [copied, setCopied] = useState(false)
  if (!open) return <Dialog open={false} />
  const seat = (c: Color) => state.players.findIndex((p) => p.color === c) + 1
  const name = (c: Color) => state.players.find((p) => p.color === c)?.name ?? c
  const [first, ...rest] = state.winners
  const w = PALETTE[first]

  const share = async () => {
    const text = `${name(first)} just won a game of Ludo Mela!`
    const url = location.origin
    try {
      if (navigator.share) return void (await navigator.share({ title: 'Ludo Mela', text, url }))
      await navigator.clipboard.writeText(`${text} ${url}`)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {} // the player closed the share sheet
  }

  return (
    <Dialog open>
      <DialogContent
        className="game-panel max-w-[calc(100%-1.5rem)] overflow-visible rounded-[1.75rem] border-[3px] border-[#f0e3cc] px-5 pt-14 pb-5 sm:max-w-sm"
        showCloseButton={false}
      >
        <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-[1.6rem]">
          <Confetti />
        </div>

        {/* Three stars, then the ribbon in the winner's color. */}
        <div className="pointer-events-none absolute inset-x-0 -top-[4.6rem] flex items-end justify-center">
          {[0, 1, 2].map((i) => (
            <motion.div
              key={i}
              initial={{ scale: 0, rotate: -40, y: 20 }}
              animate={{ scale: 1, rotate: i === 1 ? 0 : i === 0 ? -14 : 14, y: i === 1 ? 0 : 10 }}
              transition={{ type: 'spring', stiffness: 260, damping: 13, delay: 0.25 + i * 0.18 }}
            >
              <GoldStar className={cn('drop-shadow-[0_4px_4px_rgba(120,70,0,0.35)]', i === 1 ? 'size-20' : 'size-14')} />
            </motion.div>
          ))}
        </div>
        <motion.div
          className="absolute inset-x-[-0.9rem] top-2 z-10"
          initial={{ scaleX: 0.3, opacity: 0 }}
          animate={{ scaleX: 1, opacity: 1 }}
          transition={{ type: 'spring', stiffness: 300, damping: 20, delay: 0.1 }}
        >
          <div className="relative rounded-xl px-4 py-1.5 text-center shadow-[0_5px_0_rgba(0,0,0,0.18)]" style={{ background: w.base, color: w.ink }}>
            {/* folded ribbon ends */}
            <span className="absolute -bottom-2.5 left-0 h-2.5 w-3.5 [clip-path:polygon(0_0,100%_0,100%_100%)]" style={{ background: w.dark }} />
            <span className="absolute right-0 -bottom-2.5 h-2.5 w-3.5 [clip-path:polygon(0_0,100%_0,0_100%)]" style={{ background: w.dark }} />
            <DialogTitle className="font-display text-3xl leading-tight tracking-wide uppercase [text-shadow:0_2px_0_rgba(0,0,0,0.2)]">
              Winner!
            </DialogTitle>
            <DialogDescription className="font-display text-base leading-tight" style={{ color: first === 'yellow' ? w.dark : '#ffe9a8' }}>
              Well played
            </DialogDescription>
          </div>
        </motion.div>

        {/* The winner, in the spotlight. */}
        <motion.div
          className="relative mt-8 overflow-hidden rounded-2xl border-2 border-white px-4 pt-7 pb-4 text-center"
          style={{ background: `radial-gradient(circle at 50% 35%, #fffdf8 0%, ${w.light} 70%)` }}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
        >
          {[[12, 20], [84, 16], [20, 70], [80, 64], [50, 88], [30, 40], [70, 38]].map(([x, y], i) => (
            <motion.svg
              key={i}
              viewBox="0 0 24 24"
              className="absolute size-3"
              style={{ left: `${x}%`, top: `${y}%` }}
              animate={{ opacity: [0.2, 1, 0.2], scale: [0.7, 1.1, 0.7] }}
              transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.23 }}
              aria-hidden
            >
              <path d={STAR} fill={i % 2 ? GOLD : w.base} />
            </motion.svg>
          ))}
          <div className="relative mx-auto w-fit">
            <motion.div
              className="absolute -top-7 left-1/2 -translate-x-1/2 text-[#e8a92a] drop-shadow-[0_2px_0_#b07a12]"
              initial={{ y: -30, rotate: -25, opacity: 0 }}
              animate={{ y: 0, rotate: -8, opacity: 1 }}
              transition={{ type: 'spring', stiffness: 300, damping: 12, delay: 0.7 }}
            >
              <HugeiconsIcon icon={CrownIcon} size={40} strokeWidth={2.2} />
            </motion.div>
            <div className="size-24 rounded-full p-1 shadow-[0_4px_0_rgba(46,31,22,0.15)]" style={{ background: `conic-gradient(${GOLD}, #f7d77a, ${GOLD})` }}>
              <div className="size-full rounded-full bg-white p-0.5">
                <Avatar color={first} seat={seat(first)} />
              </div>
            </div>
            <span className="absolute -right-6 top-2 rounded-full px-2 font-display text-lg text-white shadow-[0_2px_0_#b07a12]" style={{ background: GOLD }}>
              1st
            </span>
          </div>
          <div className="mt-2 truncate font-display text-2xl" style={{ color: w.dark }}>
            {name(first)}
          </div>
        </motion.div>

        {/* Everyone else, in finishing order. */}
        {rest.length > 0 && (
          <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${rest.length}, minmax(0, 1fr))` }}>
            {rest.map((c, i) => (
              <motion.div
                key={c}
                className="flex min-w-0 flex-col items-center gap-1 text-center"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.9 + i * 0.12 }}
              >
                <span className="font-display text-sm text-muted-foreground">{PLACE[i + 1]}</span>
                <span className="size-12 rounded-full bg-white p-0.5 shadow-[0_3px_0_#e0caa5]" style={{ boxShadow: `0 0 0 3px ${PALETTE[c].base}, 0 4px 0 #e0caa5` }}>
                  <Avatar color={c} seat={seat(c)} />
                </span>
                <span className="w-full truncate text-sm font-bold" style={{ color: PALETTE[c].dark }}>
                  {name(c)}
                </span>
              </motion.div>
            ))}
          </div>
        )}

        <div className="grid grid-cols-[auto_auto_1fr] gap-3">
          <Button variant="chunky" size="round" className="size-12" onClick={share} aria-label={copied ? 'Link copied' : 'Share the result'}>
            <HugeiconsIcon icon={copied ? Tick02Icon : Share08Icon} />
          </Button>
          <Button variant="chunky" size="round" className="size-12" onClick={onExit} aria-label="Home">
            <HugeiconsIcon icon={Home01Icon} />
          </Button>
          <Button variant="play" size="lg" className="h-12 text-lg" onClick={onAgain} disabled={!onAgain} autoFocus>
            <HugeiconsIcon icon={Refresh01Icon} /> {onAgain ? 'Play again' : 'Host can rematch'}
          </Button>
        </div>
        <p className="sr-only" aria-live="polite">{copied ? 'Link copied' : ''}</p>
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
