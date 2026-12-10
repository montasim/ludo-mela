import { describe, expect, it } from 'vitest'
import { chooseMove } from '#/game/ai'
import { chooseDie, move, newGame, roll, type GameState } from '#/game/engine'
import { clean, fromStored } from './stored'

/** What Firebase keeps: no nulls, no empty arrays or objects. */
function asFirebase(v: unknown): unknown {
  if (Array.isArray(v)) {
    const a = v.map(asFirebase)
    return a.length ? a : undefined
  }
  if (v && typeof v === 'object') {
    const o = Object.fromEntries(Object.entries(v).flatMap(([k, x]) => (asFirebase(x) === undefined ? [] : [[k, asFirebase(x)]])))
    return Object.keys(o).length ? o : undefined
  }
  return v ?? undefined
}

describe('stored game state', () => {
  it('comes back the same after Firebase drops nulls and empty lists, at every step of a game', () => {
    let s: GameState = newGame([
      { color: 'red', name: 'A', uid: 'u1' },
      { color: 'yellow', name: 'B', cpu: true },
    ])
    let r = 7
    const rand = () => ((r = (r * 1664525 + 1013904223) >>> 0) / 2 ** 32)
    for (let i = 0; i < 3000 && s.phase !== 'over'; i++) {
      const back = fromStored(asFirebase(clean(s)) as GameState)
      expect(back).toEqual(clean(s))
      if (s.phase === 'roll') s = roll(s, 1 + Math.floor(rand() * 6))
      else {
        const c = chooseMove(s, rand)
        s = move(chooseDie(s, c.die), c.token)
      }
    }
  })
})
