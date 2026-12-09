import { BoxingGlove01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { Avatar } from '#/art/Avatar'
import { BoardArt } from '#/art/BoardArt'
import { BoardFrame } from '#/art/BoardFrame'
import { PALETTE } from '#/art/palette'
import { TokenArt } from '#/art/TokenArt'
import { COLORS, YARD, YARD_ORIGIN, pathPoints, tokenPoint, type Color } from '#/game/board'
import { previewMove, type GameState, type LastMove } from '#/game/engine'

/** Seconds a token spends on each square while walking. */
export const STEP = 0.17
const CAPTURE_FLIGHT = 0.55

const pct = (v: number) => `${((v - 0.5) / 15) * 100}%`

/** How long the last move's animation runs, so the UI can wait before the next action. */
export function moveDuration(m: LastMove | null) {
  if (!m) return 0
  const steps = m.from === YARD ? 1 : m.to - m.from
  return steps * STEP + (m.captured.length ? CAPTURE_FLIGHT : 0)
}

type TokenProps = {
  color: Color
  index: number
  pos: number
  stack: { i: number; n: number }
  movable: boolean
  delay: number
  onPick: () => void
}

function Token({ color, index, pos, stack, movable, delay, onPick }: TokenProps) {
  const [scope, animate] = useAnimate<HTMLButtonElement>()
  const calm = useReducedMotion() // reduce-motion: slide without the hop
  const prev = useRef(pos)
  const p = tokenPoint(color, pos, index)

  useLayoutEffect(() => {
    const from = prev.current
    prev.current = pos
    if (from === pos || !scope.current) return
    const pts = pathPoints(color, index, from, pos)
    const captured = pos === YARD
    const left: string[] = []
    const top: string[] = []
    const scale: number[] = []
    pts.forEach((pt, i) => {
      if (i > 0) {
        // hop: lift the token between squares
        const a = pts[i - 1]
        left.push(pct((a.x + pt.x) / 2))
        top.push(pct((a.y + pt.y) / 2))
        scale.push(calm ? 1 : captured ? 1.6 : 1.3)
      }
      left.push(pct(pt.x))
      top.push(pct(pt.y))
      scale.push(1)
    })
    // Hold the old spot until the animation (and any capture delay) starts.
    scope.current.style.left = left[0]
    scope.current.style.top = top[0]
    animate(
      scope.current,
      { left, top, scale },
      { duration: captured ? CAPTURE_FLIGHT : (pts.length - 1) * STEP, delay: captured ? delay : 0, ease: 'easeInOut' },
    )
  }, [pos]) // eslint-disable-line react-hooks/exhaustive-deps

  const spread = stack.n > 1 ? (stack.i - (stack.n - 1) / 2) * (stack.n > 2 ? 22 : 30) : 0

  return (
    <button
      ref={scope}
      type="button"
      disabled={!movable}
      onClick={onPick}
      aria-label={`${PALETTE[color].label} token ${index + 1}`}
      className="absolute aspect-square w-[calc(100%/15)] focus-visible:outline-none disabled:cursor-default"
      style={{ left: pct(p.x), top: pct(p.y), zIndex: movable ? 40 : 10 + Math.round(p.y) }}
    >
      <motion.div
        className="relative size-full"
        animate={{ x: `${spread}%`, scale: stack.n > 1 ? 0.72 : 1 }}
        transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      >
        {movable && (
          <motion.span
            className="absolute inset-[-8%] rounded-full border-[3px]"
            style={{ borderColor: PALETTE[color].dark }}
            animate={{ scale: [0.85, 1.15, 0.85], opacity: [0.9, 0.3, 0.9] }}
            transition={{ duration: 1.1, repeat: Infinity }}
          />
        )}
        <motion.div
          className="absolute inset-x-[8%] -top-[30%] bottom-[8%]"
          animate={movable ? { y: ['0%', '-12%', '0%'] } : { y: '0%' }}
          transition={movable ? { duration: 0.7, repeat: Infinity } : undefined}
        >
          <TokenArt color={color} />
        </motion.div>
      </motion.div>
    </button>
  )
}

/** `dice` is shown in the middle of the current player's yard. */
type BoardProps = { state: GameState; movable: number[]; onPick: (token: number) => void; dice: ReactNode }

/**
 * Ghost tokens on the squares each movable token would land on, so the player can choose knowingly.
 * A glove marks a move that captures. Tapping a ghost makes that move too.
 */
function LandingMarkers({ state, movable, onPick }: Omit<BoardProps, 'dice'>) {
  const color = state.players[state.turn].color
  // One ghost per starting square: tokens sharing a square land on the same spot.
  const byFrom = new Map(movable.map((i) => [state.tokens[color][i], i]))
  if (byFrom.size < 2) return null // only one real choice: the game moves it automatically

  return [...byFrom.values()].map((token) => {
    const { to, captures } = previewMove(state, token)
    const p = tokenPoint(color, to, token)
    return (
      <motion.button
        key={`${color}${token}`}
        type="button"
        onClick={() => onPick(token)}
        aria-label={`Move ${PALETTE[color].label} token ${token + 1} here${captures ? ' and capture' : ''}`}
        className="absolute z-[35] aspect-square w-[calc(100%/15)]"
        style={{ left: pct(p.x), top: pct(p.y) }}
        initial={{ opacity: 0, scale: 0.4 }}
        animate={{ opacity: 1, scale: 1 }}
        exit={{ opacity: 0 }}
      >
        <motion.span
          className="absolute inset-[4%] rounded-full border-[2px] border-dashed"
          style={{ borderColor: captures ? '#2e1f16' : PALETTE[color].dark, background: captures ? '#2e1f1622' : `${PALETTE[color].base}26` }}
          animate={{ rotate: 360 }}
          transition={{ duration: 6, repeat: Infinity, ease: 'linear' }}
        />
        <span className="absolute inset-x-[14%] -top-[20%] bottom-[14%] opacity-45">
          <TokenArt color={color} />
        </span>
        {captures && (
          <span className="absolute -top-[35%] -right-[35%] grid size-[70%] place-items-center rounded-full bg-foreground text-background shadow">
            <HugeiconsIcon icon={BoxingGlove01Icon} className="size-[75%]" />
          </span>
        )}
      </motion.button>
    )
  })
}

const ORDINAL = ['', '1st', '2nd', '3rd', '4th']

type YardProps = { color: Color; name: string | null; seat: number; place: number | null; isTurn: boolean; dice: ReactNode }

/** Player name on the yard's outer border, a glow on whose turn it is, and the dice in the middle. */
function Yard({ color, name, seat, place, isTurn, dice }: YardProps) {
  const [r, c] = YARD_ORIGIN[color]
  const p = PALETTE[color]
  const box = (x: number, y: number, w: number, h: number) => ({
    left: `${(x / 15) * 100}%`,
    top: `${(y / 15) * 100}%`,
    width: `${(w / 15) * 100}%`,
    height: `${(h / 15) * 100}%`,
  })

  // Seat not in this game: fade the yard out.
  if (!name) return <div className="pointer-events-none absolute rounded-[4.5%] bg-[#fffcf7]/65" style={box(c + 0.12, r + 0.12, 5.76, 5.76)} />

  const bandY = r === 0 ? r + 0.12 : r + 4.9 // outer edge: top band for top yards, bottom band for bottom yards
  return (
    <>
      {isTurn && (
        <motion.div
          className="pointer-events-none absolute rounded-[12%]"
          style={box(c + 0.12, r + 0.12, 5.76, 5.76)}
          animate={{ boxShadow: [`0 0 0 0.5cqw ${p.base}`, `0 0 0 1.8cqw ${p.base}55`, `0 0 0 0.5cqw ${p.base}`] }}
          transition={{ duration: 1.4, repeat: Infinity }}
        />
      )}
      <div
        className="pointer-events-none absolute flex items-center justify-center gap-[1.2cqw] px-[1cqw] font-bold"
        style={{ ...box(c + 0.12, bandY, 5.76, 0.98), fontSize: '3.1cqw', color: p.ink }}
      >
        <span className="aspect-square h-[78%] shrink-0 rounded-full bg-white/90 p-[2%]">
          <Avatar color={color} seat={seat} />
        </span>
        <span className="truncate">{name}</span>
        {place && (
          <span className="shrink-0 rounded-full bg-white px-[1.2cqw] leading-tight" style={{ color: p.dark }}>
            {ORDINAL[place]}
          </span>
        )}
      </div>
      <AnimatePresence>
        {dice && (
          <motion.div
            className="absolute z-30"
            style={box(c + 3 - 0.8, r + 3 - 0.8, 1.6, 1.6)}
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
          >
            {dice}
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}

export function Board({ state, movable, onPick, dice }: BoardProps) {
  const active = state.players.map((p) => p.color)
  const turnColor = state.players[state.turn].color
  const m = state.lastMove
  const captureDelay = m ? moveDuration({ ...m, captured: [] }) : 0

  // Group tokens that share a point so they can sit side by side.
  const groups = new Map<string, string[]>()
  const tokens = COLORS.filter((c) => active.includes(c)).flatMap((color) =>
    state.tokens[color].map((pos, index) => {
      const p = tokenPoint(color, pos, index)
      const key = `${p.x},${p.y}`
      groups.set(key, [...(groups.get(key) ?? []), `${color}${index}`])
      return { color, index, pos, key }
    }),
  )

  return (
    // @container lets text inside scale with the board (cqw units), so it fits on any screen.
    <BoardFrame>
    <div className="@container relative aspect-square w-full overflow-visible rounded-xl">
      <BoardArt arrows={!!state.rules?.arrows} />
      {COLORS.map((c) => {
        const player = state.players.find((p) => p.color === c)
        const place = state.winners.indexOf(c) + 1
        return (
          <Yard
            key={c}
            color={c}
            name={player?.name ?? null}
            seat={state.players.findIndex((p) => p.color === c) + 1}
            place={place || null}
            isTurn={c === turnColor && state.phase !== 'over'}
            dice={c === turnColor ? dice : null}
          />
        )
      })}
      <AnimatePresence>{movable.length > 0 && <LandingMarkers state={state} movable={movable} onPick={onPick} />}</AnimatePresence>
      {tokens.map((t) => {
        const g = groups.get(t.key)!
        return (
          <Token
            key={`${t.color}${t.index}`}
            color={t.color}
            index={t.index}
            pos={t.pos}
            stack={{ i: g.indexOf(`${t.color}${t.index}`), n: g.length }}
            movable={t.color === turnColor && movable.includes(t.index)}
            delay={captureDelay}
            onPick={() => onPick(t.index)}
          />
        )
      })}
    </div>
    </BoardFrame>
  )
}
