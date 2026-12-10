// Security rules, checked against the real database (database.rules.json must be published).
// It signs in as several anonymous players and tries what a cheating or curious player could.
// Hits the network, so it only runs when asked:  RULES_TEST=1 pnpm vitest run src/online/rules
// @vitest-environment node
import { deleteApp, initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, signInAnonymously } from 'firebase/auth'
import { get, getDatabase, ref, remove, serverTimestamp, set, update } from 'firebase/database'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { newGame, roll, type GameState } from '#/game/engine'
import { firebaseConfig } from './config'
import { clean } from './stored'

type User = { uid: string; db: ReturnType<typeof getDatabase>; app: FirebaseApp }
const apps: FirebaseApp[] = []

async function user(signedIn = true): Promise<User> {
  const app = initializeApp(firebaseConfig, `t${apps.length}-${Math.random()}`)
  apps.push(app)
  const uid = signedIn ? (await signInAnonymously(getAuth(app))).user.uid : ''
  return { uid, db: getDatabase(app), app }
}

const code = () => Array.from({ length: 5 }, () => 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 31)]).join('')
const ok = (p: Promise<unknown>) => expect(p).resolves.not.toThrow()
const denied = (p: Promise<unknown>) => expect(p).rejects.toThrow(/permission/i)

describe.skipIf(!process.env.RULES_TEST)('database rules', () => {
  let host: User, friend: User, stranger: User, nobody: User
  const rooms: string[] = []
  const room = (c: string, u: User, path = '') => ref(u.db, `rooms/${c}${path}`)

  /** A started 2-player game: host is red (turn 0), friend is yellow. */
  async function started(): Promise<{ c: string; s: GameState }> {
    const c = code()
    rooms.push(c)
    await set(room(c, host), { host: host.uid, count: 2, rules: { arrows: true }, seats: { red: { uid: host.uid, name: 'Host' } } })
    await set(room(c, friend, '/seats/yellow'), { uid: friend.uid, name: 'Friend' })
    const s = newGame([
      { color: 'red', name: 'Host', uid: host.uid },
      { color: 'yellow', name: 'Friend', uid: friend.uid },
    ])
    await set(room(c, host, '/state'), clean(s))
    return { c, s }
  }
  /** The same game moved on to the friend's turn (a 1 with no token out passes the turn). */
  async function friendsTurn() {
    const g = await started()
    const s = roll(g.s, 1)
    expect(s.turn).toBe(1)
    await set(room(g.c, host, '/state'), clean(s))
    return { c: g.c, s }
  }

  beforeAll(async () => {
    ;[host, friend, stranger, nobody] = await Promise.all([user(), user(), user(), user(false)])
  }, 30_000)
  afterAll(async () => {
    await Promise.all(rooms.map((c) => remove(room(c, host)).catch(() => {})))
    await Promise.all(apps.map(deleteApp))
  })

  describe('rooms', () => {
    it('lets a signed-in player make a room as its host', async () => {
      const c = code()
      rooms.push(c)
      await ok(set(room(c, host), { host: host.uid, count: 2, seats: { red: { uid: host.uid, name: 'Host' } } }))
    })
    it('refuses a room made in someone else’s name', () => denied(set(room(code(), stranger), { host: host.uid, count: 2 })))
    it('refuses a room made by someone not signed in', () => denied(set(room(code(), nobody), { host: 'x', count: 2 })))
    it('refuses bad room codes and seat counts', async () => {
      await denied(set(ref(host.db, 'rooms/abc12'), { host: host.uid, count: 2 }))
      await denied(set(ref(host.db, 'rooms/TOOLONG'), { host: host.uid, count: 2 }))
      await denied(set(room(code(), host), { host: host.uid, count: 5 }))
      await denied(set(room(code(), host), { host: host.uid, count: 1 }))
      await denied(set(room(code(), host), { host: host.uid }))
    })
    it('refuses taking over, renaming or deleting someone else’s room', async () => {
      const { c } = await started()
      await denied(set(room(c, stranger), { host: stranger.uid, count: 2 }))
      await denied(set(room(c, friend, '/host'), friend.uid))
      await denied(set(room(c, friend, '/count'), 4))
      await denied(remove(room(c, friend)))
    })
    it('lets signed-in players read a room, but nobody else, and nothing outside rooms', async () => {
      const { c } = await started()
      await ok(get(room(c, stranger)))
      await denied(get(room(c, nobody)))
      await denied(get(ref(host.db, 'rooms')))
      await denied(get(ref(host.db, '/')))
      await denied(set(ref(host.db, 'other'), 1))
    })
  })

  describe('seats', () => {
    it('lets a player take a free seat for themselves only', async () => {
      const c = code()
      rooms.push(c)
      await set(room(c, host), { host: host.uid, count: 4, seats: { red: { uid: host.uid, name: 'Host' } } })
      await ok(set(room(c, friend, '/seats/green'), { uid: friend.uid, name: 'Friend' }))
      await denied(set(room(c, friend, '/seats/yellow'), { uid: friend.uid, name: 'Friend' })) // one seat each
      await denied(set(room(c, stranger, '/seats/yellow'), { uid: friend.uid, name: 'Fake' }))
      await denied(set(room(c, stranger, '/seats/green'), { uid: stranger.uid, name: 'Thief' }))
      await denied(set(room(c, stranger, '/seats/red'), { uid: stranger.uid, name: 'Thief' }))
      await denied(set(room(c, stranger, '/seats/purple'), { uid: stranger.uid, name: 'X' }))
      await denied(set(room(c, stranger, '/seats/blue'), { uid: stranger.uid, name: 'A name far too long' }))
      // Renaming: only your own seat, and you can't hand it to someone else.
      await ok(set(room(c, friend, '/seats/green/name'), 'Renamed'))
      await denied(set(room(c, stranger, '/seats/green/name'), 'Hacked'))
      await denied(set(room(c, friend, '/seats/green/uid'), stranger.uid))
      // Leaving: only your own seat.
      await denied(remove(room(c, stranger, '/seats/green')))
      await ok(remove(room(c, friend, '/seats/green')))
    })
    it('refuses new seats once the game has started', async () => {
      const { c } = await started()
      await denied(set(room(c, stranger, '/seats/green'), { uid: stranger.uid, name: 'Late' }))
      await denied(set(room(c, friend, '/seats/yellow/name'), 'Too late')) // names are fixed once playing
    })
  })

  describe('online marker', () => {
    it('lets a player mark only themselves online', async () => {
      const { c } = await started()
      await ok(set(room(c, friend, `/online/${friend.uid}`), true))
      await denied(set(room(c, friend, `/online/${friend.uid}`), 'yes'))
      await denied(set(room(c, stranger, `/online/${friend.uid}`), true))
      await denied(remove(room(c, stranger, `/online/${friend.uid}`)))
      await ok(remove(room(c, friend, `/online/${friend.uid}`)))
    })
  })

  describe('game state', () => {
    it('refuses a move from a player when it is not their turn', async () => {
      const { c, s } = await started() // red's (the host's) turn
      await denied(set(room(c, friend, '/state'), clean(roll(s, 4))))
      await denied(update(room(c, friend, '/state'), { dice: 6, seq: s.seq + 1 }))
      await denied(set(room(c, friend, '/state/tokens/yellow/0'), 50))
    })
    it('refuses a move from someone not in the game', async () => {
      const { c, s } = await friendsTurn()
      await denied(set(room(c, stranger, '/state'), clean(roll(s, 6))))
      await denied(set(room(c, nobody, '/state'), clean(roll(s, 6))))
    })
    it('takes a move from the player whose turn it is', async () => {
      const { c, s } = await friendsTurn()
      await ok(set(room(c, friend, '/state'), clean(roll(s, 6))))
      const back = (await get(room(c, friend, '/state/seq'))).val()
      expect(back).toBe(s.seq + 1)
    })
    it('refuses skipped or replayed moves (seq must go up by one)', async () => {
      const { c, s } = await friendsTurn()
      await denied(set(room(c, friend, '/state'), { ...clean(roll(s, 6)), seq: s.seq + 2 }))
      await denied(set(room(c, friend, '/state'), { ...clean(roll(s, 6)), seq: s.seq }))
      await denied(set(room(c, friend, '/state'), { ...clean(roll(s, 6)), seq: s.seq - 1 }))
    })
    it('refuses a state with parts missing, or wiping the game', async () => {
      const { c, s } = await friendsTurn()
      await denied(set(room(c, friend, '/state'), { seq: s.seq + 1 }))
      await denied(remove(room(c, friend, '/state')))
    })
    it('refuses a player taking over another seat by rewriting the players', async () => {
      const { c, s } = await friendsTurn()
      const next = clean(roll(s, 6))
      next.players[0] = { ...next.players[0], uid: friend.uid }
      await denied(set(room(c, friend, '/state'), next))
      // Nor by handing a seat to the computer, or dropping its player.
      const bot = clean(roll(s, 6))
      bot.players[0] = { color: 'red', name: 'Host', cpu: true }
      await denied(set(room(c, friend, '/state'), bot))
      await denied(update(room(c, friend, '/state'), { seq: s.seq + 1, 'players/0/uid': null }))
      // A normal move from the same position still goes through.
      await ok(set(room(c, friend, '/state'), clean(roll(s, 6))))
    })
    it('refuses a non-host starting or restarting the game', async () => {
      const c = code()
      rooms.push(c)
      await set(room(c, host), { host: host.uid, count: 2, seats: { red: { uid: host.uid, name: 'Host' } } })
      await set(room(c, friend, '/seats/yellow'), { uid: friend.uid, name: 'Friend' })
      const s = newGame([
        { color: 'red', name: 'Host', uid: host.uid },
        { color: 'yellow', name: 'Friend', uid: friend.uid },
      ])
      await denied(set(room(c, friend, '/state'), clean(s)))
      await ok(set(room(c, host, '/state'), clean(s)))
      await denied(set(room(c, friend, '/state'), clean(s))) // a rematch is the host's call
    })
    it('lets only the host change the room rules', async () => {
      const c = code()
      rooms.push(c)
      await set(room(c, host), { host: host.uid, count: 2, rules: { arrows: true }, seats: { red: { uid: host.uid, name: 'Host' } } })
      await set(room(c, friend, '/seats/yellow'), { uid: friend.uid, name: 'Friend' })
      await denied(set(room(c, friend, '/rules'), { arrows: false }))
      await denied(set(room(c, stranger, '/rules'), { arrows: false }))
      await ok(set(room(c, host, '/rules'), { arrows: false }))
    })
    it('lets the players chat in their own name, briefly, and never rewrite a message', async () => {
      const { c } = await started()
      const msg = (u: User, text: unknown, by = u.uid) => ({ uid: by, text, at: serverTimestamp() })
      await denied(set(room(c, stranger, '/chat/m0'), msg(stranger, 'hi')))
      await denied(set(room(c, nobody, '/chat/m0'), msg(nobody, 'hi', 'x')))
      await denied(set(room(c, friend, '/chat/m0'), msg(friend, 'hi', host.uid))) // not as someone else
      await denied(set(room(c, friend, '/chat/m0'), msg(friend, '')))
      await denied(set(room(c, friend, '/chat/m0'), msg(friend, 'x'.repeat(81))))
      await denied(set(room(c, friend, '/chat/m0'), { uid: friend.uid, text: 'hi', at: 1 })) // server time only
      await ok(set(room(c, friend, '/chat/m1'), msg(friend, 'Nice move!')))
      await ok(set(room(c, host, '/chat/m2'), msg(host, 'x'.repeat(80))))
      await denied(set(room(c, friend, '/chat/m1'), msg(friend, 'edited')))
      await denied(remove(room(c, friend, '/chat/m1')))
      expect((await get(room(c, stranger, '/chat/m1'))).val().text).toBe('Nice move!')
    })

    it('lets the players pause for everyone, in their own name, and any of them resume', async () => {
      const { c } = await started()
      await denied(set(room(c, stranger, '/paused'), { by: stranger.uid, name: 'Stranger' }))
      await denied(set(room(c, nobody, '/paused'), { by: 'x', name: 'Nobody' }))
      await denied(set(room(c, friend, '/paused'), { by: host.uid, name: 'Host' })) // not in someone else's name
      await denied(set(room(c, friend, '/paused'), { by: friend.uid, name: 'A name far too long to show' }))
      await ok(set(room(c, friend, '/paused'), { by: friend.uid, name: 'Friend' }))
      await denied(remove(room(c, stranger, '/paused')))
      await ok(remove(room(c, host, '/paused'))) // anyone in the game resumes
    })
    it('lets the other players hand an offline player to the computer, and nobody else', async () => {
      const { c } = await started()
      await denied(set(room(c, stranger, '/standIn/red'), true))
      await denied(set(room(c, nobody, '/standIn/red'), true))
      await denied(set(room(c, friend, '/standIn/red'), 'yes'))
      await ok(set(room(c, friend, '/standIn/red'), true))
      await ok(remove(room(c, host, '/standIn/red'))) // the player taking their seat back
    })
    it('lets a player move for an offline player only once the computer stands in', async () => {
      const { c, s } = await started() // the host's (red's) turn, and the host's app is closed
      await denied(set(room(c, friend, '/state'), clean(roll(s, 4))))
      await set(room(c, friend, '/standIn/red'), true)
      await ok(set(room(c, friend, '/state'), clean(roll(s, 4))))
      await denied(set(room(c, stranger, '/state'), clean(roll(roll(s, 4), 2))))
    })
    it('refuses moving for a player who is still online, stand-in or not', async () => {
      const { c, s } = await started()
      await set(room(c, host, `/online/${host.uid}`), true)
      await set(room(c, friend, '/standIn/red'), true)
      await denied(set(room(c, friend, '/state'), clean(roll(s, 4))))
    })
    it('lets any player in the game move for a bot', async () => {
      const c = code()
      rooms.push(c)
      await set(room(c, host), { host: host.uid, count: 3, seats: { red: { uid: host.uid, name: 'Host' } } })
      await set(room(c, friend, '/seats/yellow'), { uid: friend.uid, name: 'Friend' })
      const s = { ...newGame([
        { color: 'red', name: 'Host', uid: host.uid },
        { color: 'green', name: 'Bot 2', cpu: true },
        { color: 'yellow', name: 'Friend', uid: friend.uid },
      ]), turn: 1 }
      await set(room(c, host, '/state'), clean(s))
      await denied(set(room(c, stranger, '/state'), clean(roll(s, 3))))
      await ok(set(room(c, friend, '/state'), clean(roll(s, 3))))
    })
    it('lets the host move for bots and skip players at any time', async () => {
      const { c, s } = await friendsTurn()
      await ok(set(room(c, host, '/state'), clean(roll(s, 6))))
    })
  })
})
