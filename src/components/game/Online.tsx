import { ArrowLeft01Icon, Cancel01Icon, Copy01Icon, GlobeIcon, Login03Icon, PlayIcon, RoboticIcon, Share08Icon, Tick02Icon, UserAdd01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Avatar } from '#/art/Avatar'
import { PALETTE } from '#/art/palette'
import { Button } from '#/components/ui/button'
import { SEATS, type Color } from '#/game/board'
import type { GameState } from '#/game/engine'
import { getRules } from '#/game/settings'
import { CODE_LENGTH, cleanCode, createRoom, joinRoom, leaveSeat, seatOf, sendState, signIn, startGame, watchRoom, type Room } from '#/online/room'
import { cn } from 'cn'
import { Game } from './Game'

const NAME_KEY = 'ludo-mela:name'
const roomLink = (code: string) => `${location.origin}/?room=${code}`
/** Keep the room in the address bar, so a reload (or the link) brings this phone back to its seat. */
const showInUrl = (code: string | null) => history.replaceState(null, '', code ? `/?room=${code}` : '/')

type Props = { joinCode?: string; onExit: () => void }

/** Online play: make or join a room, wait in the lobby, then play with friends on their own phones. */
export function Online({ joinCode, onExit }: Props) {
  const [uid, setUid] = useState<string | null>(null)
  const [name, setName] = useState(() => localStorage.getItem(NAME_KEY) ?? '')
  const [count, setCount] = useState<2 | 3 | 4>(2)
  const [typed, setTyped] = useState(joinCode ?? '')
  const [code, setCode] = useState<string | null>(null)
  const [room, setRoom] = useState<Room | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [working, setWorking] = useState(false)
  // A move made here shows at once, before the database echoes it back.
  const [mine, setMine] = useState<GameState | null>(null)

  const player = name.trim() || 'Player'
  const run = async (job: () => Promise<void>) => {
    setError(null)
    setWorking(true)
    try {
      await job()
    } catch (e) {
      setError(e instanceof Error ? e.message.replace(/^Firebase: /, '') : 'Something went wrong')
    } finally {
      setWorking(false)
    }
  }

  useEffect(() => {
    void run(async () => setUid(await signIn()))
  }, [])

  // Opened from an invite link: join straight away once signed in, if this phone knows the player's
  // name. A first-timer gets the form with the code filled in, to type their name first.
  useEffect(() => {
    if (uid && joinCode && !code && localStorage.getItem(NAME_KEY)) void join(joinCode)
  }, [uid]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!code || !uid) return
    showInUrl(code)
    return watchRoom(code, uid, setRoom, (e) => setError(e.message))
  }, [code, uid])

  const enter = (c: string) => {
    localStorage.setItem(NAME_KEY, player)
    setRoom(undefined)
    setCode(c)
  }
  const create = () => run(async () => enter(await createRoom(player, count, getRules())))
  const join = (raw: string) =>
    run(async () => {
      const c = cleanCode(raw)
      if (c.length !== CODE_LENGTH) throw new Error(`Room codes have ${CODE_LENGTH} letters`)
      await joinRoom(c, player)
      enter(c)
    })
  const leave = async () => {
    if (room && uid && !room.state && room.host !== uid) {
      const seat = seatOf(room, uid)
      if (seat) await leaveSeat(room.code, seat).catch(() => {})
    }
    showInUrl(null)
    setCode(null)
    setRoom(undefined)
    setMine(null)
  }
  const exit = () => {
    void leave()
    onExit()
  }

  // ---- In a room ----
  if (code) {
    if (room === undefined) return <Centered>Opening room {code}…</Centered>
    if (room === null || !uid)
      return (
        <Centered>
          This room is closed.
          <Button variant="chunky" size="lg" className="mt-4 h-12 text-base" onClick={() => void leave()}>
            <HugeiconsIcon icon={ArrowLeft01Icon} /> Back
          </Button>
        </Centered>
      )

    const host = room.host === uid
    const myColor = seatOf(room, uid)
    if (room.state && myColor) {
      const shown = mine && mine.seq > room.state.seq ? mine : room.state
      const bots = room.state.players.filter((p) => p.cpu).map((p) => p.color)
      const away = room.state.players.filter((p) => p.uid && !room.online[p.uid]).map((p) => p.color)
      return (
        <Game
          state={shown}
          online={{ mine: host ? [myColor, ...bots] : [myColor], host, away }}
          onChange={(next) => {
            setMine(next)
            void sendState(room.code, shown.seq, next)
              // Saved or refused, the room now has the real state: stop showing this copy.
              .catch(() => {})
              .finally(() => setMine((cur) => (cur === next ? null : cur)))
          }}
          onExit={exit}
        />
      )
    }
    if (room.state || !myColor)
      return (
        <Centered>
          {room.state ? 'That game has already started without you.' : 'You no longer have a seat in this room.'}
          <Button variant="chunky" size="lg" className="mt-4 h-12 text-base" onClick={() => void leave()}>
            <HugeiconsIcon icon={ArrowLeft01Icon} /> Back
          </Button>
        </Centered>
      )
    return <Lobby room={room} uid={uid} host={host} working={working} error={error} onStart={() => run(() => startGame(room))} onLeave={() => void leave()} />
  }

  // ---- Make or join a room ----
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 py-7">
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Button variant="chunky" size="round" onClick={onExit} aria-label="Back">
          <HugeiconsIcon icon={ArrowLeft01Icon} />
        </Button>
        <h1 className="text-center font-display text-3xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">Play online</h1>
        <span className="size-11" />
      </header>

      <label className="grid gap-1.5 font-bold">
        Your name
        <input
          value={name}
          maxLength={14}
          placeholder="Player"
          onChange={(e) => setName(e.target.value)}
          autoFocus={!!joinCode}
          className="h-12 rounded-2xl border-[3px] border-[#ecdcc0] bg-white px-3 font-bold outline-none focus:border-[#d9c39b]"
        />
      </label>

      <section className="game-panel relative mt-3 grid gap-4 px-5 pt-8 pb-5" aria-labelledby="new-room">
        <h2 id="new-room" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={UserAdd01Icon} size={18} /> New room
        </h2>
        <div className="grid grid-cols-3 gap-2.5" role="radiogroup" aria-label="Number of players">
          {([2, 3, 4] as const).map((n) => (
            <Button
              key={n}
              type="button"
              role="radio"
              aria-checked={count === n}
              variant={count === n ? 'dark' : 'chunky'}
              className="h-12 font-display text-xl"
              onClick={() => setCount(n)}
            >
              {n}
            </Button>
          ))}
        </div>
        <p className="-mt-1 text-center text-sm font-semibold text-muted-foreground">Seats nobody takes are played by the computer.</p>
        <Button variant="play" size="game" onClick={create} disabled={!uid || working}>
          <HugeiconsIcon icon={GlobeIcon} /> Make a room
        </Button>
      </section>

      <section className="game-panel relative mt-3 grid gap-3 px-5 pt-8 pb-5" aria-labelledby="join-room">
        <h2 id="join-room" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={Login03Icon} size={18} /> Join a friend
        </h2>
        <form
          className="grid grid-cols-[1fr_auto] gap-2"
          onSubmit={(e) => {
            e.preventDefault()
            void join(typed)
          }}
        >
          <label className="sr-only" htmlFor="room-code">
            Room code
          </label>
          <input
            id="room-code"
            value={typed}
            onChange={(e) => setTyped(cleanCode(e.target.value))}
            placeholder="CODE"
            autoCapitalize="characters"
            autoComplete="off"
            className="h-12 min-w-0 rounded-2xl border-[3px] border-[#ecdcc0] bg-white px-3 text-center font-display text-2xl tracking-[0.3em] outline-none focus:border-[#d9c39b]"
          />
          <Button type="submit" variant="chunky" size="lg" className="h-12 text-base" disabled={!uid || working || typed.length !== CODE_LENGTH}>
            Join
          </Button>
        </form>
      </section>

      {error && (
        <p role="alert" className="rounded-2xl bg-[#fde3e5] px-4 py-3 text-center font-semibold text-[#9b1f2b]">
          {error}
        </p>
      )}
      {!uid && !error && <p className="text-center font-semibold text-muted-foreground">Connecting…</p>}
    </main>
  )
}

type LobbyProps = { room: Room; uid: string; host: boolean; working: boolean; error: string | null; onStart: () => void; onLeave: () => void }

/** Waiting room: the code to share, who has joined, and the host's Start button. */
function Lobby({ room, uid, host, working, error, onStart, onLeave }: LobbyProps) {
  const [copied, setCopied] = useState(false)
  const seats = SEATS[room.count]
  const people = seats.filter((c) => room.seats[c]).length

  const invite = async () => {
    const url = roomLink(room.code)
    try {
      if (navigator.share) return void (await navigator.share({ title: 'Ludo Mela', text: `Join my Ludo Mela game! Room ${room.code}`, url }))
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {} // the share sheet was closed
  }

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 py-7">
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Button variant="chunky" size="round" onClick={onLeave} aria-label="Leave room">
          <HugeiconsIcon icon={ArrowLeft01Icon} />
        </Button>
        <h1 className="text-center font-display text-3xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">Room</h1>
        <span className="size-11" />
      </header>

      <section className="game-panel grid gap-3 px-5 py-5 text-center">
        <p className="font-semibold text-muted-foreground">Send your friends this code or the link</p>
        <p className="font-display text-5xl tracking-[0.25em] text-foreground" aria-label={`Room code ${room.code.split('').join(' ')}`}>
          {room.code}
        </p>
        <Button variant="chunky" size="lg" className="h-12 text-base" onClick={invite}>
          <HugeiconsIcon icon={copied ? Tick02Icon : 'share' in navigator ? Share08Icon : Copy01Icon} />
          {copied ? 'Link copied' : 'Invite friends'}
        </Button>
      </section>

      <ul className="grid gap-2.5" aria-label="Seats">
        {seats.map((c: Color, i) => {
          const seat = room.seats[c]
          const here = seat && room.online[seat.uid]
          return (
            <motion.li key={c} layout className="flex items-center gap-3 rounded-2xl border-[3px] bg-white px-3 py-2" style={{ borderColor: PALETTE[c].light }}>
              <span className={cn('size-11 shrink-0', !seat && 'opacity-40 grayscale')}>
                <Avatar color={c} seat={i + 1} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-bold" style={{ color: seat ? PALETTE[c].dark : undefined }}>
                  {seat ? seat.name : 'Waiting for a friend…'}
                  {seat?.uid === uid && <span className="ml-1.5 text-sm text-muted-foreground">(you)</span>}
                </span>
                <span className="block text-xs font-semibold text-muted-foreground">
                  {seat ? (room.host === seat.uid ? 'Host' : here ? 'Ready' : 'Offline') : 'The computer plays if nobody joins'}
                </span>
              </span>
              {seat && host && seat.uid !== uid ? (
                // The host can free a seat, e.g. for a friend who came back on another browser.
                <Button variant="chunky" size="icon-sm" className="shrink-0 rounded-full" onClick={() => void leaveSeat(room.code, c)} aria-label={`Remove ${seat.name}`}>
                  <HugeiconsIcon icon={Cancel01Icon} size={16} />
                </Button>
              ) : seat ? (
                <span className={cn('size-3 shrink-0 rounded-full', here ? 'bg-[#2fb36f]' : 'bg-[#d8c9ad]')} aria-hidden />
              ) : (
                <HugeiconsIcon icon={RoboticIcon} size={18} className="shrink-0 text-muted-foreground" />
              )}
            </motion.li>
          )
        })}
      </ul>

      {host ? (
        <Button variant="play" size="game" onClick={onStart} disabled={working || people < 2}>
          <HugeiconsIcon icon={PlayIcon} /> {people < 2 ? 'Waiting for friends…' : people < seats.length ? 'Start (bots fill in)' : 'Start the game'}
        </Button>
      ) : (
        <p className="rounded-2xl bg-secondary px-4 py-3 text-center font-semibold">Waiting for the host to start…</p>
      )}
      {error && (
        <p role="alert" className="rounded-2xl bg-[#fde3e5] px-4 py-3 text-center font-semibold text-[#9b1f2b]">
          {error}
        </p>
      )}
    </main>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center font-semibold text-muted-foreground">{children}</main>
}
