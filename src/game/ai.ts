// The computer player: scores every move it could make now and picks the best, with a little
// randomness so it doesn't play the same way every game. Looks one move ahead only.
import { FINISH, LAST_TRACK, SAFE, YARD, trackIndex, type Color } from './board'
import { chooseDie, currentColor, legalMoves, move, usableDice, type GameState } from './engine'

export type Choice = { die: number; token: number }

/** True if a rival token on the track could reach `cell` with one roll. */
function inDanger(s: GameState, color: Color, cell: number | null) {
  if (cell === null || SAFE.has(cell)) return false
  return s.players.some(({ color: other }) => {
    if (other === color || s.winners.includes(other)) return false
    return s.tokens[other].some((pos) => {
      const at = trackIndex(other, pos)
      if (at === null) return false
      const gap = (cell - at + 52) % 52
      return gap >= 1 && gap <= 6 && pos + gap <= LAST_TRACK // the rival really passes this cell
    })
  })
}

function score(s: GameState, choice: Choice, rand: () => number) {
  const color = currentColor(s)
  const next = move(chooseDie(s, choice.die), choice.token)
  const { from, to, captured, shortcut } = next.lastMove!
  const fromCell = trackIndex(color, from)
  const toCell = trackIndex(color, to)
  let points = rand() * 6
  points += captured.length * 100
  if (to === FINISH) points += 80
  else if (from <= LAST_TRACK && to > LAST_TRACK) points += 50 // into the home lane: safe from now on
  if (shortcut) points += 30
  if (from === YARD) points += 40
  if (toCell !== null && SAFE.has(toCell)) points += 15
  if (inDanger(next, color, toCell)) points -= 45
  if (from !== YARD && inDanger(s, color, fromCell) && !inDanger(next, color, toCell)) points += 25 // escaped
  points += (to - Math.max(from, 0)) * 0.5 + Math.max(from, 0) * 0.1 // progress, slightly favouring the leader
  return points
}

/** The die and token the computer plays now (phase 'move'). */
export function chooseMove(s: GameState, rand: () => number = Math.random): Choice {
  const choices = usableDice(s).flatMap((die) => legalMoves(chooseDie(s, die)).map((token) => ({ die, token })))
  if (!choices.length) throw new Error('No move to choose')
  let best = choices[0]
  let bestScore = -Infinity
  for (const c of choices) {
    const p = score(s, c, rand)
    if (p > bestScore) [best, bestScore] = [c, p]
  }
  return best
}
