// Pure Ludo rules. Every function returns a new state, so the same engine can later run
// against a Firebase-synced state for online play.
import { COLORS, FINISH, SAFE, YARD, arrowJump, trackIndex, type Color } from './board'

export type Player = { color: Color; name: string }

export type LastMove = {
  color: Color
  token: number
  from: number
  to: number
  captured: { color: Color; token: number; from: number }[]
  /** Set when the token landed on an arrow's tail and slid to `to`. */
  shortcut?: boolean
}

/** Optional rules, chosen in Settings. */
export type Rules = { arrows: boolean }

export type GameState = {
  players: Player[]
  tokens: Record<Color, number[]>
  turn: number
  dice: number | null
  phase: 'roll' | 'move' | 'over'
  sixes: number
  /** Colors in the order they finished. */
  winners: Color[]
  lastMove: LastMove | null
  notice: string | null
  /** Increments on every change; handy for animations and syncing. */
  seq: number
  rules?: Rules
}

export function newGame(players: Player[], rules: Rules = { arrows: false }): GameState {
  if (players.length < 2 || players.length > 4) throw new Error('Ludo needs 2–4 players')
  if (new Set(players.map((p) => p.color)).size !== players.length) throw new Error('Colors must be unique')
  return {
    players,
    tokens: Object.fromEntries(COLORS.map((c) => [c, [YARD, YARD, YARD, YARD]])) as GameState['tokens'],
    turn: 0,
    dice: null,
    phase: 'roll',
    sixes: 0,
    winners: [],
    lastMove: null,
    notice: null,
    seq: 0,
    rules,
  }
}

export const currentColor = (s: GameState) => s.players[s.turn].color

function canMove(pos: number, dice: number) {
  if (pos === YARD) return dice === 6
  return pos + dice <= FINISH // exact roll needed to finish
}

export function legalMoves(s: GameState): number[] {
  if (s.phase !== 'move' || s.dice === null) return []
  const dice = s.dice
  return s.tokens[currentColor(s)].flatMap((pos, i) => (canMove(pos, dice) ? [i] : []))
}

function passTurn(s: GameState, notice: string | null): GameState {
  let turn = s.turn
  do turn = (turn + 1) % s.players.length
  while (s.winners.includes(s.players[turn].color))
  return { ...s, turn, phase: 'roll', sixes: 0, notice }
}

export function roll(prev: GameState, value: number): GameState {
  if (prev.phase !== 'roll') throw new Error('Not time to roll')
  if (!Number.isInteger(value) || value < 1 || value > 6) throw new Error('Dice must be 1–6')
  const name = prev.players[prev.turn].name
  const s: GameState = { ...prev, dice: value, sixes: value === 6 ? prev.sixes + 1 : 0, lastMove: null, notice: null, seq: prev.seq + 1 }
  if (s.sixes === 3) return passTurn(s, `Three 6s in a row — ${name} loses the turn`)
  const next: GameState = { ...s, phase: 'move' }
  return legalMoves(next).length ? next : passTurn(s, `${name} has no moves`)
}

/** What a move would do, without making it: where the token lands and whether it captures. */
export function previewMove(s: GameState, token: number) {
  const m = move(s, token).lastMove!
  return { to: m.to, captures: m.captured.length > 0 }
}

export function move(prev: GameState, token: number): GameState {
  if (!legalMoves(prev).includes(token)) throw new Error('Illegal move')
  const color = currentColor(prev)
  const dice = prev.dice!
  const tokens = structuredClone(prev.tokens)
  const from = tokens[color][token]
  let to = from === YARD ? 0 : from + dice
  const jump = prev.rules?.arrows ? arrowJump(color, to) : null
  if (jump !== null) to = jump
  tokens[color][token] = to

  const captured: LastMove['captured'] = []
  const cell = trackIndex(color, to)
  if (cell !== null && !SAFE.has(cell)) {
    for (const { color: other } of prev.players) {
      if (other === color) continue
      tokens[other].forEach((pos, i) => {
        if (trackIndex(other, pos) === cell) {
          captured.push({ color: other, token: i, from: pos })
          tokens[other][i] = YARD
        }
      })
    }
  }

  const name = prev.players[prev.turn].name
  let s: GameState = { ...prev, tokens, lastMove: { color, token, from, to, captured, shortcut: jump !== null }, notice: null, seq: prev.seq + 1 }

  if (tokens[color].every((p) => p === FINISH)) {
    const winners = [...s.winners, color]
    const left = s.players.filter((p) => !winners.includes(p.color))
    if (left.length === 1) return { ...s, winners: [...winners, left[0].color], phase: 'over', notice: `${name} finished! Game over` }
    return passTurn({ ...s, winners }, `${name} finished in place ${winners.length}!`)
  }

  // Bonus roll for a 6, a capture, an arrow shortcut, or bringing a token home.
  if (dice === 6 || captured.length || jump !== null || to === FINISH) {
    return { ...s, phase: 'roll' }
  }
  return passTurn(s, null)
}

/** The player took too long to roll or move: the turn goes to the next player. */
export function timeOut(prev: GameState): GameState {
  if (prev.phase === 'over') return prev
  const name = prev.players[prev.turn].name
  return passTurn({ ...prev, dice: null, lastMove: null, seq: prev.seq + 1 }, `${name} ran out of time`)
}
