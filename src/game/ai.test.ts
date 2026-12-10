import { describe, expect, it } from 'vitest'
import { YARD } from './board'
import { chooseMove } from './ai'
import { chooseDie, legalMoves, move, newGame, roll, type GameState } from './engine'

const still = () => 0 // no randomness, so the choices are predictable
const two = () => newGame([{ color: 'red', name: 'A' }, { color: 'yellow', name: 'B', cpu: true }])
const withTokens = (s: GameState, t: Partial<GameState['tokens']>): GameState => ({ ...s, tokens: { ...s.tokens, ...t } })

describe('computer player', () => {
  it('captures when it can', () => {
    // red at 2 can capture yellow on red's square 5 with the 3; red at 20 would just walk on
    const s = roll(withTokens(two(), { red: [20, 2, YARD, YARD], yellow: [31, YARD, YARD, YARD] }), 3)
    expect(chooseMove(s, still)).toEqual({ die: 3, token: 1 })
  })

  it('brings a token out on a 6 rather than inching along', () => {
    const s = roll(roll(withTokens(two(), { red: [30, YARD, YARD, YARD] }), 6), 1)
    expect(chooseMove(s, still)).toMatchObject({ die: 6 })
    expect(chooseMove(s, still).token).not.toBe(0)
  })

  it('steps out of reach of a rival right behind it', () => {
    // yellow 34 sits on board cell 8, 2 squares behind red's token at 10. With a 5, red can move
    // that token to 15 (out of reach) or its leader from 40 to 45; it saves the one in danger.
    const s = roll(withTokens(two(), { red: [10, 40, YARD, YARD], yellow: [34, YARD, YARD, YARD] }), 5)
    expect(chooseMove(s, still)).toEqual({ die: 5, token: 0 })
  })

  it('finishes whole games against itself', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let r = seed
      const rand = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 2 ** 32)
      let s = newGame(['red', 'green', 'yellow', 'blue'].map((c) => ({ color: c as 'red', name: c, cpu: true })), { arrows: seed % 2 === 0 })
      for (let i = 0; i < 20000 && s.phase !== 'over'; i++) {
        if (s.phase === 'roll') s = roll(s, 1 + Math.floor(rand() * 6))
        else {
          const c = chooseMove(s, rand)
          s = move(chooseDie(s, c.die), c.token)
        }
      }
      expect(s.phase).toBe('over')
    }
  })

  it('beats a player who moves at random most of the time', () => {
    let wins = 0
    for (let seed = 1; seed <= 60; seed++) {
      let r = seed * 7919
      const rand = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 2 ** 32)
      let s = newGame([{ color: 'red', name: 'Random' }, { color: 'yellow', name: 'CPU', cpu: true }])
      while (s.winners.length === 0) {
        if (s.phase === 'roll') s = roll(s, 1 + Math.floor(rand() * 6))
        else if (s.players[s.turn].cpu) {
          const c = chooseMove(s, rand)
          s = move(chooseDie(s, c.die), c.token)
        } else {
          const legal = legalMoves(s)
          s = move(s, legal[Math.floor(rand() * legal.length)])
        }
      }
      if (s.winners[0] === 'yellow') wins++
    }
    expect(wins).toBeGreaterThan(40)
  })
})
