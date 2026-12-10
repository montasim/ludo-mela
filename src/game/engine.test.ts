import { describe, expect, it } from 'vitest'
import { COLORS, CORNER_TAILS, FINISH, HOME_COLUMN, SAFE, START, TRACK, UTURN_TAIL, YARD, arrowJump, slidePoints, tokenPoint } from './board'
import { chooseDie, diceFor, legalMoves, movableTokens, move, newGame, previewMove, roll, timeOut, usableDice, type GameState } from './engine'

const two = () => newGame([{ color: 'red', name: 'A' }, { color: 'yellow', name: 'B' }])
const withTokens = (s: GameState, t: Partial<GameState['tokens']>): GameState => ({ ...s, tokens: { ...s.tokens, ...t } })

describe('board', () => {
  it('has 52 unique track cells and walks into the home column', () => {
    expect(TRACK).toHaveLength(52)
    expect(new Set(TRACK.map(String)).size).toBe(52)
    expect(SAFE.size).toBe(8)
    // red's last track cell sits right next to its home column
    expect(TRACK[50]).toEqual([7, 0])
    expect(HOME_COLUMN.red[0]).toEqual([7, 1])
    expect(tokenPoint('green', 0, 0)).toEqual({ x: 8.5, y: 1.5 })
    // square 4 → 5 is a single diagonal step around the inner corner
    expect(TRACK[4]).toEqual([6, 5])
    expect(TRACK[5]).toEqual([5, 6])
    const diagonal = TRACK.filter((c, i) => {
      const p = TRACK[(i + 51) % 52]
      return p[0] !== c[0] && p[1] !== c[1]
    })
    expect(diagonal).toHaveLength(4)
  })
})

describe('rules', () => {
  it('needs a 6 to leave the yard', () => {
    const s = roll(two(), 4)
    expect(s.phase).toBe('roll')
    expect(s.turn).toBe(1)
    expect(s.notice).toMatch(/no moves/)
    const six = roll(two(), 6)
    expect(six.phase).toBe('roll') // a 6 rolls again before anything moves
    expect(six.bank).toEqual([6])
    const both = roll(six, 2)
    expect(both.phase).toBe('move')
    expect(both.dice).toBe(6)
    expect(legalMoves(both)).toEqual([0, 1, 2, 3])
    const out = move(both, 0)
    expect(out.tokens.red[0]).toBe(0)
    expect(out.dice).toBe(2) // now the 2, which only the new token can use
    expect(legalMoves(out)).toEqual([0])
    const done = move(out, 0)
    expect(done.tokens.red[0]).toBe(2)
    expect(done.turn).toBe(1)
  })

  it('lets the player pick which banked die to use', () => {
    const s = roll(roll(withTokens(two(), { red: [10, YARD, YARD, YARD] }), 6), 3)
    expect(usableDice(s)).toEqual([6, 3])
    const three = chooseDie(s, 3)
    expect(legalMoves(three)).toEqual([0])
    const moved = move(three, 0)
    expect(moved.tokens.red[0]).toBe(13)
    expect(moved.dice).toBe(6)
    expect(() => chooseDie(moved, 3)).toThrow()
  })

  it('remembers the number rolled, even when another banked die is up next', () => {
    const s = roll(roll(withTokens(two(), { red: [10, YARD, YARD, YARD] }), 6), 3)
    expect(s.dice).toBe(6) // the first usable die is selected
    expect(s.lastRoll).toBe(3) // but the dice shows the 3 just rolled
  })
  it('says which dice can move each token, so the player picks the token first', () => {
    // A token out on the track moves with the 6 or the 3; a token in the yard only with the 6.
    const s = roll(roll(withTokens(two(), { red: [10, YARD, YARD, YARD] }), 6), 3)
    expect(movableTokens(s)).toEqual([0, 1, 2, 3])
    expect(diceFor(s, 0)).toEqual([6, 3])
    expect(diceFor(s, 1)).toEqual([6])
    const twoSixes = roll(roll(roll(withTokens(two(), { red: [10, YARD, YARD, YARD] }), 6), 6), 2)
    expect(diceFor(twoSixes, 0)).toEqual([6, 2]) // each different number once
  })
  it('lets the player take an earned bonus roll before moving the banked dice', () => {
    const s: GameState = { ...withTokens(two(), { red: [10, YARD, YARD, YARD] }), phase: 'move', dice: 6, bank: [6], bonus: 1 }
    expect(() => roll({ ...s, bonus: 0 }, 3)).toThrow() // no bonus: move first
    const three = roll(s, 3)
    expect(three.bank).toEqual([6, 3]) // the new roll joins the banked dice
    expect(three.bonus).toBe(0)
    expect(three.phase).toBe('move')
    const six = roll(s, 6)
    expect(six.bank).toEqual([6, 6])
    expect(six.phase).toBe('roll') // a 6 rolls again, as always
    expect(six.sixes).toBe(1) // a fresh run: two more 6s before the turn is lost
  })
  it('takes an earned roll once the banked dice are used', () => {
    // red at 2 rolls 6 then 3: the 3 captures yellow on shared cell 5; the 6 is still to come
    const s = roll(roll(withTokens(two(), { red: [2, YARD, YARD, YARD], yellow: [31, YARD, YARD, YARD] }), 6), 3)
    const hit = move(chooseDie(s, 3), 0)
    expect(hit.tokens.yellow[0]).toBe(YARD)
    expect(hit.phase).toBe('move') // the 6 first
    const after = move(hit, 0)
    expect(after.phase).toBe('roll')
    expect(after.turn).toBe(0)
  })

  it('captures on normal squares, gives a bonus roll, but not on safe squares', () => {
    // yellow token on shared cell 5 (yellow pos 31), red at pos 2 rolls 3
    let s = withTokens(two(), { red: [2, YARD, YARD, YARD], yellow: [31, YARD, YARD, YARD] })
    const rolled = roll(s, 3)
    expect(previewMove(rolled, 0)).toEqual({ to: 5, captures: true })
    expect(rolled.tokens.yellow[0]).toBe(31) // preview changes nothing
    s = move(rolled, 0)
    expect(s.tokens.yellow[0]).toBe(YARD)
    expect(s.lastMove?.captured).toHaveLength(1)
    expect(s.turn).toBe(0)

    // yellow on star cell 8 (yellow pos 34) is safe
    let t = withTokens(two(), { red: [5, YARD, YARD, YARD], yellow: [34, YARD, YARD, YARD] })
    t = move(roll(t, 3), 0)
    expect(t.tokens.yellow[0]).toBe(34)
    expect(t.turn).toBe(1)
  })

  it('needs an exact roll to finish', () => {
    const s = withTokens(two(), { red: [54, YARD, YARD, YARD] })
    expect(roll(s, 3).turn).toBe(1) // overshoot → no moves
    const done = move(roll(s, 2), 0)
    expect(done.tokens.red[0]).toBe(FINISH)
    expect(done.turn).toBe(0) // bonus roll for reaching home
  })

  it('loses the turn on three 6s', () => {
    let s = withTokens(two(), { red: [10, YARD, YARD, YARD] })
    s = roll(roll(roll(s, 6), 6), 6)
    expect(s.turn).toBe(1)
    expect(s.tokens.red[0]).toBe(10) // the banked 6s are lost too
    expect(s.bank).toEqual([])
  })

  it('ends the game when only one player is left', () => {
    const s = withTokens(two(), { red: [FINISH, FINISH, FINISH, 55] })
    const over = move(roll(s, 1), 3)
    expect(over.phase).toBe('over')
    expect(over.winners).toEqual(['red', 'yellow'])
  })
})

describe('arrow shortcuts', () => {
  const arrows = (on: boolean) => newGame([{ color: 'red', name: 'A' }, { color: 'yellow', name: 'B' }], { arrows: on })

  it('slides any token from a corner arrow tail to its head and gives another roll', () => {
    // yellow's square 30 is the board's square 4 (red's 4 → 5 corner)
    const s = roll({ ...withTokens(arrows(true), { yellow: [27, YARD, YARD, YARD] }), turn: 1 }, 3)
    const after = move(s, 0)
    expect(after.tokens.yellow[0]).toBe(31)
    expect(after.lastMove).toMatchObject({ from: 27, to: 31, shortcut: true })
    expect(after.phase).toBe('roll')
    expect(after.turn).toBe(1)
    expect(previewMove(s, 0).to).toBe(31)
  })

  it('takes the rounded arrow straight into the home lane', () => {
    const s = roll(withTokens(arrows(true), { red: [45, YARD, YARD, YARD] }), 3)
    const after = move(s, 0)
    expect(after.tokens.red[0]).toBe(51)
    expect(after.turn).toBe(0)
  })

  it("ignores another color's rounded arrow", () => {
    // yellow's square 22 is red's rounded-arrow tail; yellow just stops there
    const s = roll({ ...withTokens(arrows(true), { yellow: [20, YARD, YARD, YARD] }), turn: 1 }, 2)
    expect(move(s, 0).tokens.yellow[0]).toBe(22)
  })

  it('records the tail and glides from it to the head, for every color and arrow', () => {
    const s = roll(withTokens(arrows(true), { red: [45, YARD, YARD, YARD] }), 3)
    expect(move(s, 0).lastMove).toMatchObject({ via: UTURN_TAIL, to: 51 })
    for (const c of COLORS) {
      const tails = [UTURN_TAIL, ...[...CORNER_TAILS].map((cell) => (cell - START[c] + 52) % 52)]
      for (const via of tails) {
        const to = arrowJump(c, via)!
        const pts = slidePoints(c, via, 0)
        expect(pts[0]).toEqual(tokenPoint(c, via, 0))
        expect(pts.at(-1)).toEqual(tokenPoint(c, to, 0))
      }
    }
  })

  it('does nothing when switched off', () => {
    const s = roll(withTokens(arrows(false), { red: [1, 45, YARD, YARD] }), 3)
    const after = move(s, 0)
    expect(after.tokens.red[0]).toBe(4)
    expect(after.lastMove?.shortcut).toBe(false)
    expect(after.turn).toBe(1)
  })
})

describe('turn timer', () => {
  it('passes the turn when a player runs out of time, before or after rolling', () => {
    const late = timeOut(two())
    expect(late.turn).toBe(1)
    expect(late.phase).toBe('roll')
    expect(late.notice).toBe('A ran out of time')

    const rolled = roll(withTokens(two(), { red: [3, YARD, YARD, YARD] }), 2)
    expect(rolled.phase).toBe('move')
    const skipped = timeOut(rolled)
    expect(skipped.tokens.red[0]).toBe(3)
    expect(skipped.turn).toBe(1)
    expect(skipped.sixes).toBe(0)
  })
})
