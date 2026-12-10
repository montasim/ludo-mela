// Online rooms on Firebase Realtime Database. A room holds its seats and the whole game state;
// the phone whose turn it is runs the (pure) engine and writes the next state for everyone.
//
// rooms/<CODE>
//   host: uid                 who made the room; starts the game and plays the bots
//   count: 2 | 3 | 4          seats in the game
//   rules: { arrows }
//   createdAt: server time
//   seats/<color>: { uid, name }
//   online/<uid>: true        while that player's app is open (removed on disconnect)
//   state: GameState          once the host starts
import { initializeApp, type FirebaseApp } from 'firebase/app'
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { getDatabase, onDisconnect, onValue, ref, runTransaction, serverTimestamp, set, type Database } from 'firebase/database'
import { SEATS, type Color } from '#/game/board'
import { newGame, type GameState, type Player, type Rules } from '#/game/engine'
import { firebaseConfig } from './config'
import { clean, fromStored } from './stored'

export type Seat = { uid: string; name: string }
export type Room = {
  code: string
  host: string
  count: 2 | 3 | 4
  rules: Rules
  seats: Partial<Record<Color, Seat>>
  online: Record<string, boolean>
  state: GameState | null
}

let app: FirebaseApp | null = null
let db: Database | null = null
let me: Promise<string> | null = null

function database() {
  app ??= initializeApp(firebaseConfig)
  db ??= getDatabase(app)
  return db
}

/** This device's player id: an anonymous Firebase sign-in that survives reloads. */
export function signIn(): Promise<string> {
  database()
  me ??= new Promise((resolve, reject) => {
    const auth = getAuth(app!)
    const stop = onAuthStateChanged(auth, (user) => {
      if (user) {
        stop()
        resolve(user.uid)
      }
    })
    signInAnonymously(auth).catch((e) => {
      me = null
      reject(e)
    })
  })
  return me
}

// No 0/O, 1/I/L: codes are read out loud and typed on phones.
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 5
const newCode = () =>
  Array.from(crypto.getRandomValues(new Uint32Array(CODE_LENGTH)), (n) => ALPHABET[n % ALPHABET.length]).join('')
export const cleanCode = (s: string) =>
  s
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, CODE_LENGTH)

/** Make a room and take its first seat. Returns the room code. */
export async function createRoom(name: string, count: 2 | 3 | 4, rules: Rules): Promise<string> {
  const uid = await signIn()
  for (let tries = 0; tries < 5; tries++) {
    const code = newCode()
    const seat: Seat = { uid, name }
    const made = await runTransaction(ref(database(), `rooms/${code}`), (cur) =>
      cur ? undefined : { host: uid, count, rules, createdAt: serverTimestamp(), seats: { [SEATS[count][0]]: seat } },
    )
    if (made.committed) return code
  }
  throw new Error('Could not make a room, try again')
}

/** Take the first free seat in a room (or the one this device already has). Returns its color. */
export async function joinRoom(code: string, name: string): Promise<Color> {
  const uid = await signIn()
  const room = await readRoom(code)
  if (!room) throw new Error('No room with that code')
  const mine = seatOf(room, uid)
  if (mine) return mine
  if (room.state) throw new Error('That game has already started')
  for (const color of SEATS[room.count]) {
    const r = await runTransaction(ref(database(), `rooms/${code}/seats/${color}`), (cur) => (cur ? undefined : { uid, name }))
    if (r.committed) return color
  }
  throw new Error('That room is full')
}

/** Give up a seat in the lobby (before the game starts). */
export async function leaveSeat(code: string, color: Color) {
  await set(ref(database(), `rooms/${code}/seats/${color}`), null)
}

export const seatOf = (room: Room, uid: string) =>
  (Object.entries(room.seats) as [Color, Seat][]).find(([, s]) => s.uid === uid)?.[0] ?? null

function readRoom(code: string): Promise<Room | null> {
  return new Promise((resolve, reject) => {
    const stop = onValue(
      ref(database(), `rooms/${code}`),
      (snap) => {
        stop()
        resolve(snap.exists() ? toRoom(code, snap.val()) : null)
      },
      reject,
    )
  })
}

/** Follow a room live. Also marks this device as online in it until the app closes. */
export function watchRoom(code: string, uid: string, onRoom: (room: Room | null) => void, onError: (e: Error) => void) {
  const db = database()
  const here = ref(db, `rooms/${code}/online/${uid}`)
  const stopConn = onValue(ref(db, '.info/connected'), (snap) => {
    if (snap.val() !== true) return
    void onDisconnect(here)
      .remove()
      .then(() => set(here, true))
  })
  const stopRoom = onValue(ref(db, `rooms/${code}`), (snap) => onRoom(snap.exists() ? toRoom(code, snap.val()) : null), onError)
  return () => {
    stopConn()
    stopRoom()
    void set(here, null)
  }
}

/** Host only: start the game. Empty seats are played by the computer (on the host's phone). */
export async function startGame(room: Room) {
  const players: Player[] = SEATS[room.count].map((color, i) => {
    const seat = room.seats[color]
    return seat ? { color, name: seat.name, uid: seat.uid } : { color, name: `Bot ${i + 1}`, cpu: true }
  })
  await set(ref(database(), `rooms/${room.code}/state`), clean(newGame(players, room.rules)))
}

/**
 * Send the next state. It only lands if nobody changed the game since `base` (the seq this move
 * was made from), so two phones can never both make a move from the same position.
 */
export async function sendState(code: string, base: number, next: GameState): Promise<boolean> {
  const r = await runTransaction(ref(database(), `rooms/${code}/state`), (cur: GameState | null) => (cur && cur.seq !== base ? undefined : clean(next)), {
    applyLocally: false,
  })
  return r.committed
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRoom(code: string, v: any): Room {
  return {
    code,
    host: v.host,
    count: v.count,
    rules: { arrows: !!v.rules?.arrows },
    seats: v.seats ?? {},
    online: v.online ?? {},
    state: v.state ? fromStored(v.state) : null,
  }
}
