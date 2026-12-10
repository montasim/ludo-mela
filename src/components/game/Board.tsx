import { BoxingGlove01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion, useAnimate, useReducedMotion } from 'motion/react'
import { useLayoutEffect, useRef } from 'react'
import { BoardArt } from '#/art/BoardArt'
import { BoardFrame } from '#/art/BoardFrame'
import { useBoardTheme } from '#/art/theme'
import { PALETTE } from '#/art/palette'
import { TokenArt } from '#/art/TokenArt'
import { COLORS, YARD, YARD_ORIGIN, pathPoints, slidePoints, tokenPoint, type Color } from '#/game/board'
import { previewMove, type GameState, type LastMove } from '#/game/engine'

/** Seconds a token spends on each square while walking. */
export const STEP = 0.17
const CAPTURE_FLIGHT = 0.55
/** An arrow shortcut: a short pause on the tail, then the glide to the head. */
const SLIDE_PAUSE = 0.15
const SLIDE = 0.5

const pct = (v: number) => `${((v - 0.5) / 15) * 100}%`

/** How long the last move's animation runs, so the UI can wait before the next action. */
export function moveDuration(m: LastMove | null) {
  if (!m) return 0
  return walkSteps(m) * STEP + (m.via !== undefined ? SLIDE_PAUSE + SLIDE : 0) + (m.captured.length ? CAPTURE_FLIGHT : 0)
}

/** Squares the token hops along before any arrow slide. */
export const walkSteps = (m: LastMove) => (m.from === YARD ? 1 : (m.via ?? m.to) - m.from)

/** Seconds into the move when the arrow slide starts (null: no slide). */
export const slideStart = (m: LastMove) => (m.via === undefined ? null : walkSteps(m) * STEP + SLIDE_PAUSE)

type TokenProps = {
  color: Color
  index: number
  pos: number
  stack: { i: number; n: number }
  movable: boolean
  delay: number
  /** Set when this token's last move took an arrow from this tail square. */
  via?: number
  onPick: () => void
}

function Token({ color, index, pos, stack, movable, delay, via, onPick }: TokenProps) {
  const [scope, animate] = useAnimate<HTMLButtonElement>()
  const calm = useReducedMotion() // reduce-motion: slide without the hop
  const prev = useRef(pos)
  const p = tokenPoint(color, pos, index)

  useLayoutEffect(() => {
    const from = prev.current
    prev.current = pos
    if (from === pos || !scope.current) return
    const slide = via !== undefined && from !== YARD && pos !== YARD
    const pts = pathPoints(color, index, from, slide ? via : pos)
    const captured = pos === YARD
    const left: string[] = []
    const top: string[] = []
    const scale: number[] = []
    const times: number[] = []
    const key = (x: number, y: number, s: number, t: number) => {
      left.push(pct(x))
      top.push(pct(y))
      scale.push(s)
      times.push(t)
    }
    pts.forEach((pt, i) => {
      if (i > 0) {
        // hop: lift the token between squares
        const a = pts[i - 1]
        key((a.x + pt.x) / 2, (a.y + pt.y) / 2, calm ? 1 : captured ? 1.6 : 1.3, (i - 0.5) * STEP)
      }
      key(pt.x, pt.y, 1, i * STEP)
    })
    let duration = (pts.length - 1) * STEP
    if (slide) {
      // Rest on the tail, then glide along the arrow without hopping, swelling a little on the way.
      const glide = slidePoints(color, via, index)
      const start = duration + SLIDE_PAUSE
      key(glide[0].x, glide[0].y, 1, start) // hold on the tail until the glide starts
      glide.slice(1).forEach((pt, i, all) => key(pt.x, pt.y, calm || i === all.length - 1 ? 1 : 1.25, start + ((i + 1) / all.length) * SLIDE))
      duration = start + SLIDE
    }
    // Hold the old spot until the animation (and any capture delay) starts.
    scope.current.style.left = left[0]
    scope.current.style.top = top[0]
    animate(
      scope.current,
      { left, top, scale },
      captured
        ? { duration: CAPTURE_FLIGHT, delay, ease: 'easeInOut' }
        : { duration, times: times.map((t) => t / duration), ease: 'easeInOut' },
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
type BoardProps = {
  state: GameState
  /** Tokens that can move with any banked die. */
  movable: number[]
  onPick: (token: number) => void
  /** Tokens the selected die moves, with a ghost where each lands; tapping a ghost moves with that die. */
  ghosts?: number[]
  onGhost?: (token: number) => void
}

/**
 * Ghost tokens on the squares each movable token would land on, so the player can choose knowingly.
 * A glove marks a move that captures. Tapping a ghost makes that move too; ghosts sit above tokens,
 * so a ghost landing on another movable token still gets the tap.
 */
function LandingMarkers({ state, movable, onPick }: Pick<BoardProps, 'state' | 'movable' | 'onPick'>) {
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
        className="absolute z-[45] aspect-square w-[calc(100%/15)]"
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

type YardProps = { color: Color; inGame: boolean; isTurn: boolean; surface: string }

/** A glow around the yard whose turn it is; seats not in this game fade out. */
function Yard({ color, inGame, isTurn, surface }: YardProps) {
  const [r, c] = YARD_ORIGIN[color]
  const p = PALETTE[color]
  const box = { left: `${((c + 0.12) / 15) * 100}%`, top: `${((r + 0.12) / 15) * 100}%`, width: `${(5.76 / 15) * 100}%`, height: `${(5.76 / 15) * 100}%` }
  if (!inGame) return <div className="pointer-events-none absolute rounded-[4.5%] opacity-65" style={{ ...box, background: surface }} />
  if (!isTurn) return null
  return (
    <motion.div
      className="pointer-events-none absolute rounded-[12%]"
      style={box}
      animate={{ boxShadow: [`0 0 0 0.5cqw ${p.base}`, `0 0 0 1.8cqw ${p.base}55`, `0 0 0 0.5cqw ${p.base}`] }}
      transition={{ duration: 1.4, repeat: Infinity }}
    />
  )
}

export function Board({ state, movable, onPick, ghosts = movable, onGhost = onPick }: BoardProps) {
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

  const surface = useBoardTheme().surface
  return (
    // @container lets text inside scale with the board (cqw units), so it fits on any screen.
    <BoardFrame>
    <div data-tour="board" className="@container relative aspect-square w-full overflow-visible rounded-xl">
      <BoardArt arrows={!!state.rules?.arrows} />
      {COLORS.map((c) => {
        return <Yard key={c} color={c} inGame={active.includes(c)} isTurn={c === turnColor && state.phase !== 'over'} surface={surface} />
      })}
      <AnimatePresence>{ghosts.length > 0 && <LandingMarkers state={state} movable={ghosts} onPick={onGhost} />}</AnimatePresence>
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
            via={m && m.color === t.color && m.token === t.index && m.to === t.pos ? m.via : undefined}
            onPick={() => onPick(t.index)}
          />
        )
      })}
    </div>
    </BoardFrame>
  )
}
