import { COLORS, YARD } from '#/game/board'
import type { GameState } from '#/game/engine'

/** The room of this phone's online game, for Back to your online game on the home screen. */
export const ROOM_KEY = 'ludo-mela:room'

// Firebase drops undefined values, empty arrays and nulls; strip them going in, put them back coming out.
export const clean = (s: GameState) => JSON.parse(JSON.stringify(s)) as GameState

/** Rebuild a full GameState from what Firebase stored. */
export function fromStored(s: Partial<GameState> & Pick<GameState, 'players' | 'turn' | 'phase' | 'seq'>): GameState {
  const list = <T,>(v: T[] | Record<string, T> | undefined): T[] => (Array.isArray(v) ? v : v ? Object.values(v) : [])
  return {
    ...s,
    players: list(s.players),
    tokens: Object.fromEntries(COLORS.map((c) => [c, list(s.tokens?.[c]).length ? list(s.tokens?.[c]) : [YARD, YARD, YARD, YARD]])) as GameState['tokens'],
    dice: s.dice ?? null,
    bank: list(s.bank),
    bonus: s.bonus ?? 0,
    sixes: s.sixes ?? 0,
    winners: list(s.winners),
    lastMove: s.lastMove ? { ...s.lastMove, captured: list(s.lastMove.captured) } : null,
    notice: s.notice ?? null,
  }
}
