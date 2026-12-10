// Pure Ludo rules. Every function returns a new state, so the same engine can later run
// against a Firebase-synced state for online play.
import { COLORS, FINISH, SAFE, YARD, arrowJump, trackIndex, type Color } from './board'

/** `cpu`: the computer plays this seat. `uid`: the online player in it. */
export type Player = { color: Color; name: string; cpu?: boolean; uid?: string }

export type LastMove = {
  color: Color
  token: number
  from: number
  to: number
  captured: { color: Color; token: number; from: number }[]
  /** Set when the token landed on an arrow's tail and slid to `to`. */
  shortcut?: boolean
  /** With a shortcut: the arrow's tail, where the token stopped walking before it slid. */
  via?: number
}

/** Optional rules, chosen in Settings. */
export type Rules = { arrows: boolean }

export type GameState = {
  players: Player[]
  tokens: Record<Color, number[]>
  turn: number
  /** The die being moved with now, or the last one rolled. */
  dice: number | null
  /** The number the last roll showed (dice can point at another banked die). Missing in older saves. */
  lastRoll?: number
  /** Rolled dice not used yet. A 6 rolls again at once; the moves come when the rolling is done. */
  bank?: number[]
  /** Extra rolls earned by captures, arrow shortcuts and tokens reaching home: taken when the bank is used up, or earlier if the player likes. */
  bonus?: number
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
    bank: [],
    bonus: 0,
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

const movesWith = (s: GameState, dice: number) => s.tokens[currentColor(s)].flatMap((pos, i) => (canMove(pos, dice) ? [i] : []))

export function legalMoves(s: GameState): number[] {
  if (s.phase !== 'move' || s.dice === null) return []
  return movesWith(s, s.dice)
}

/** Banked dice that can move a token right now (another may become usable after a move). */
export function usableDice(s: GameState): number[] {
  return s.phase === 'move' ? (s.bank ?? []).filter((d) => movesWith(s, d).length) : []
}

/** Tokens that some usable banked die can move: the player picks the token, then the die. */
export function movableTokens(s: GameState): number[] {
  return [...new Set(usableDice(s).flatMap((d) => movesWith(s, d)))].sort()
}

/** The different banked dice that can move this token. */
export function diceFor(s: GameState, token: number): number[] {
  return [...new Set(usableDice(s))].filter((d) => movesWith(s, d).includes(token))
}

/** Pick which banked die to move with next. */
export function chooseDie(s: GameState, dice: number): GameState {
  if (!usableDice(s).includes(dice)) throw new Error('That die cannot move')
  return { ...s, dice, seq: s.seq + 1 }
}

function passTurn(s: GameState, notice: string | null): GameState {
  let turn = s.turn
  do turn = (turn + 1) % s.players.length
  while (s.winners.includes(s.players[turn].color))
  return { ...s, turn, phase: 'roll', sixes: 0, bank: [], bonus: 0, notice }
}

/** Move with the next usable banked die; when none is left, take an earned roll or pass the turn. */
function nextDie(s: GameState): GameState {
  const dice = (s.bank ?? []).find((d) => movesWith(s, d).length)
  if (dice !== undefined) return { ...s, dice, phase: 'move' }
  if (s.bonus) return { ...s, bank: [], bonus: s.bonus - 1, sixes: 0, phase: 'roll' }
  return passTurn({ ...s, bank: [] }, null)
}

/** True when the player may roll now: the roll phase, or an earned bonus roll while dice are still banked. */
export const canRollNow = (s: GameState) => s.phase === 'roll' || (s.phase === 'move' && (s.bonus ?? 0) > 0)

export function roll(prev: GameState, value: number): GameState {
  if (!canRollNow(prev)) throw new Error('Not time to roll')
  // Taking a bonus roll early: it starts a fresh run of rolls, and the banked dice wait their turn.
  if (prev.phase === 'move') prev = { ...prev, phase: 'roll', bonus: (prev.bonus ?? 0) - 1, sixes: 0 }
  if (!Number.isInteger(value) || value < 1 || value > 6) throw new Error('Dice must be 1–6')
  const name = prev.players[prev.turn].name
  const bank = [...(prev.bank ?? []), value]
  const s: GameState = { ...prev, dice: value, lastRoll: value, bank, sixes: value === 6 ? prev.sixes + 1 : 0, lastMove: null, notice: null, seq: prev.seq + 1 }
  if (s.sixes === 3) return passTurn(s, `Three 6s in a row — ${name} loses the turn`)
  if (value === 6) return s // roll again; the moves come after
  const next = nextDie(s)
  return next.turn !== prev.turn ? { ...next, notice: `${name} has no moves` } : next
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
  const landed = to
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
  // Games saved before the bank existed hold just the one die.
  const bank = [...(prev.bank ?? [dice])]
  bank.splice(bank.indexOf(dice), 1)
  // A capture, an arrow shortcut or a token reaching home earns another roll.
  const bonus = (prev.bonus ?? 0) + (captured.length || jump !== null || to === FINISH ? 1 : 0)
  const s: GameState = { ...prev, tokens, bank, bonus, lastMove: { color, token, from, to, captured, shortcut: jump !== null, ...(jump !== null && { via: landed }) }, notice: null, seq: prev.seq + 1 }

  if (tokens[color].every((p) => p === FINISH)) {
    const winners = [...s.winners, color]
    const left = s.players.filter((p) => !winners.includes(p.color))
    if (left.length === 1) return { ...s, winners: [...winners, left[0].color], phase: 'over', notice: `${name} finished! Game over` }
    return passTurn({ ...s, winners }, `${name} finished in place ${winners.length}!`)
  }
  return nextDie(s)
}

/** The player took too long to roll or move: the turn goes to the next player. */
export function timeOut(prev: GameState): GameState {
  if (prev.phase === 'over') return prev
  const name = prev.players[prev.turn].name
  return passTurn({ ...prev, dice: null, lastMove: null, seq: prev.seq + 1 }, `${name} ran out of time`)
}
