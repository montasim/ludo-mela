// Plays many complete random games for every setup and checks every step against the rules.
import { describe, expect, it } from 'vitest'
import { CORNER_TAILS, FINISH, LAST_TRACK, SAFE, SEATS, UTURN_TAIL, YARD, trackIndex } from './board'
import { chooseDie, legalMoves, move, newGame, roll, usableDice, type GameState } from './engine'

// Small seeded RNG so a failure can be replayed.
function rng(seed: number) {
  return () => {
    seed = (seed * 1664525 + 1013904223) >>> 0
    return seed / 2 ** 32
  }
}

type Stats = { moves: number; shortcuts: number; uturns: number; captures: number; threeSixes: number }

function playOut(count: 2 | 3 | 4, arrows: boolean, seed: number, stats: Stats) {
  const rand = rng(seed)
  const colors = SEATS[count]
  let s: GameState = newGame(colors.map((c, i) => ({ color: c, name: `P${i}` })), { arrows })
  for (let step = 0; step < 20000; step++) {
    if (s.phase === 'over') break
    expect(s.winners).not.toContain(s.players[s.turn].color)
    if (s.phase === 'roll') {
      const value = 1 + Math.floor(rand() * 6)
      const before = s
      s = roll(s, value)
      if (s.notice?.startsWith('Three 6s')) {
        stats.threeSixes++
        expect(s.turn).not.toBe(before.turn)
      } else if (value === 6) {
        // a 6 is banked and the same player rolls again
        expect(s.phase).toBe('roll')
        expect(s.turn).toBe(before.turn)
        expect(s.bank).toEqual([...(before.bank ?? []), 6])
      } else if (s.phase === 'roll') {
        // nothing in the bank can move: take another earned roll, or the turn passes on
        if (before.bonus) expect([s.turn, s.bonus]).toEqual([before.turn, before.bonus - 1])
        else expect(s.turn).not.toBe(before.turn)
        expect(s.bank).toEqual([])
      }
      continue
    }
    // Sometimes use a different banked die first.
    const usable = usableDice(s)
    expect(usable).toContain(s.dice)
    if (rand() < 0.5) s = chooseDie(s, usable[Math.floor(rand() * usable.length)])
    const dice = s.dice!
    const legal = legalMoves(s)
    expect(legal.length).toBeGreaterThan(0)
    const color = s.players[s.turn].color
    const token = legal[Math.floor(rand() * legal.length)]
    const from = s.tokens[color][token]
    const next = move(s, token)
    const m = next.lastMove!
    stats.moves++

    // where the token should be
    let to = from === YARD ? 0 : from + dice
    let jumped = false
    if (arrows) {
      const cell = trackIndex(color, to)
      if (to === UTURN_TAIL) (to = LAST_TRACK + 1), (jumped = true), stats.uturns++
      else if (cell !== null && CORNER_TAILS.has(cell)) (to += 1), (jumped = true)
    }
    if (jumped) stats.shortcuts++
    expect(m.to).toBe(to)
    expect(m.shortcut).toBe(jumped)
    expect(next.tokens[color][token]).toBe(to)
    expect(to).toBeLessThanOrEqual(FINISH)

    // captures: only opponents on the landing cell, never on a safe square
    const cell = trackIndex(color, to)
    for (const c of colors) {
      if (c === color) continue
      next.tokens[c].forEach((p, i) => {
        const was = s.tokens[c][i]
        const hit = cell !== null && !SAFE.has(cell) && trackIndex(c, was) === cell
        expect(p).toBe(hit ? YARD : was)
        if (hit) expect(m.captured).toContainEqual({ color: c, token: i, from: was })
      }, 60_000)
    }
    stats.captures += m.captured.length

    // nobody else's tokens change; positions stay in range
    for (const c of colors) for (const p of next.tokens[c]) expect(p === YARD || (p >= 0 && p <= FINISH)).toBe(true)

    // who plays next
    const done = next.tokens[color].every((p) => p === FINISH)
    if (next.phase === 'over') {
      expect(done).toBe(true)
    } else if (done) {
      expect(next.winners).toContain(color)
      expect(next.turn).not.toBe(s.turn)
    } else {
      // the used die leaves the bank; earned rolls wait until it is empty
      expect(next.bank).toHaveLength(next.turn === s.turn && next.phase === 'move' ? s.bank!.length - 1 : 0)
      const earned = (s.bonus ?? 0) + (m.captured.length > 0 || jumped || to === FINISH ? 1 : 0)
      if (next.phase === 'move') expect(next.turn).toBe(s.turn)
      else if (earned) expect([next.turn, next.bonus]).toEqual([s.turn, earned - 1])
      else expect(next.turn).not.toBe(s.turn)
    }
    s = next
  }

  expect(s.phase).toBe('over')
  expect([...s.winners].sort()).toEqual([...colors].sort())
  // everyone but the last place finished all 4 tokens
  for (const c of s.winners.slice(0, -1)) expect(s.tokens[c].every((p) => p === FINISH)).toBe(true)
}

describe('full random games', () => {
  for (const count of [2, 3, 4] as const)
    for (const arrows of [true, false])
      it(`${count} players, arrows ${arrows ? 'on' : 'off'}: 60 games finish by the rules`, () => {
        const stats: Stats = { moves: 0, shortcuts: 0, uturns: 0, captures: 0, threeSixes: 0 }
        for (let seed = 1; seed <= 60; seed++) playOut(count, arrows, seed * 7919 + count, stats)
        expect(stats.captures).toBeGreaterThan(0)
        expect(stats.threeSixes).toBeGreaterThan(0)
        if (arrows) {
          expect(stats.shortcuts).toBeGreaterThan(0)
          expect(stats.uturns).toBeGreaterThan(0)
        } else expect(stats.shortcuts).toBe(0)
      }, 60_000)
})
