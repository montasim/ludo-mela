import { ArrowLeft01Icon, Cancel01Icon, Copy01Icon, Edit02Icon, PlayIcon, RoboticIcon, Share08Icon, Tick02Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { Avatar } from '#/art/Avatar'
import { PALETTE } from '#/art/palette'
import { Button } from '#/components/ui/button'
import { Switch } from '#/components/ui/switch'
import { DiceFace } from '#/art/DiceFace'
import { TokenArt } from '#/art/TokenArt'
import { COLORS, SEATS, type Color } from '#/game/board'
import type { GameState } from '#/game/engine'
import { getRules } from '#/game/settings'
import {
  CODE_LENGTH,
  cleanCode,
  closeRoom,
  createRoom,
  joinRoom,
  leaveSeat,
  renameSeat,
  seatOf,
  sendState,
  setRoomRules,
  setSeatCount,
  sendChat,
  setPaused,
  setStandIn,
  signIn,
  startGame,
  watchRoom,
  type Room,
} from '#/online/room'
import { ROOM_KEY } from '#/online/stored'
import { cn } from 'cn'
import { Game } from './Game'

const NAME_KEY = 'ludo-mela:name'
const savedName = () => localStorage.getItem(NAME_KEY) ?? ''
const roomLink = (code: string) => `${location.origin}/?room=${code}`
/** Keep the room in the address bar, so a reload (or the link) brings this phone back to its seat. */
const showInUrl = (code: string | null) => history.replaceState(null, '', code ? `/?room=${code}` : '/')
const message = (e: unknown) => (e instanceof Error ? e.message.replace(/^Firebase: /, '') : 'Something went wrong')

/**
 * `create`: make a room straight away (the host's one tap). `joinCode`: join that room straight away
 * (a friend opening an invite link). Neither: ask for a room code.
 */
type Props = { create?: boolean; joinCode?: string; onExit: () => void }

/** Online play: make or join a room, wait in the lobby, then play with friends on their own phones. */
export function Online({ create, joinCode, onExit }: Props) {
  const [uid, setUid] = useState<string | null>(null)
  const [code, setCode] = useState<string | null>(null)
  const [room, setRoom] = useState<Room | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  /** Asking for a room code: the start screen without an invite, or after a link didn't work. */
  const [asking, setAsking] = useState(!create && !joinCode)
  const [typed, setTyped] = useState(joinCode ? cleanCode(joinCode) : '')
  const [working, setWorking] = useState(false)
  // A move made here shows at once, before the database echoes it back.
  const [mine, setMine] = useState<GameState | null>(null)

  const join = async (raw: string) => {
    setError(null)
    setWorking(true)
    try {
      const c = cleanCode(raw)
      if (c.length !== CODE_LENGTH) throw new Error(`Room codes have ${CODE_LENGTH} letters`)
      await joinRoom(c, savedName())
      enter(c)
    } catch (e) {
      if (localStorage.getItem(ROOM_KEY) === cleanCode(raw)) localStorage.removeItem(ROOM_KEY)
      setError(message(e))
      setAsking(true)
    } finally {
      setWorking(false)
    }
  }
  const enter = (c: string) => {
    localStorage.setItem(ROOM_KEY, c)
    setRoom(undefined)
    setCode(c)
    setAsking(false)
  }

  // Sign in, then do what this screen was opened for, with no questions asked. Only once: making or
  // joining a room twice at the same moment would make two rooms or take two seats.
  const opened = useRef(false)
  useEffect(() => {
    if (opened.current) return
    opened.current = true
    signIn()
      .then(async (id) => {
        setUid(id)
        if (create) enter(await createRoom(savedName(), 2, getRules()))
        else if (joinCode) await join(joinCode)
      })
      .catch((e) => setError(message(e)))
  }, []) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!code || !uid) return
    showInUrl(code)
    return watchRoom(code, uid, setRoom, (e) => setError(e.message))
  }, [code, uid])

  // Back in the game: take your seat back from the computer.
  const myColor = room && uid ? seatOf(room, uid) : null
  useEffect(() => {
    if (room && myColor && room.standIn[myColor] && uid && room.online[uid]) void setStandIn(room.code, myColor, false).catch(() => {})
  }, [room, myColor, uid])

  const leave = async () => {
    // A game in progress stays on the home screen to come back to; anything else is done with.
    if (!(room?.state && myColor)) localStorage.removeItem(ROOM_KEY)
    if (room && uid && !room.state) {
      // The host leaving the lobby closes the room; anyone else just frees their seat.
      if (room.host === uid) await closeRoom(room.code).catch(() => {})
      else {
        const seat = seatOf(room, uid)
        if (seat) await leaveSeat(room.code, seat).catch(() => {})
      }
    }
    showInUrl(null)
    onExit()
  }

  // ---- In a room ----
  if (code && uid) {
    if (room === undefined) return <Waiting title="Opening room" text={`Room ${code}`} />
    if (room === null) return <Centered onBack={leave}>This room is closed.</Centered>

    const host = room.host === uid
    if (room.state && myColor) {
      const shown = mine && mine.seq > room.state.seq ? mine : room.state
      const players = room.state.players
      const away = players.filter((p) => p.uid && !room.online[p.uid]).map((p) => p.color)
      const computer = players.filter((p) => p.cpu || (room.standIn[p.color] && away.includes(p.color))).map((p) => p.color)
      // One phone runs the computer: the first player in seat order who is here.
      const runsComputer = players.find((p) => p.uid && room.online[p.uid])?.uid === uid
      return (
        <Game
          state={shown}
          online={{
            mine: runsComputer ? [myColor, ...computer] : [myColor],
            host,
            away,
            computer,
            onStandIn: (c) => void setStandIn(room.code, c, true).catch(() => {}),
            pausedBy: room.paused ? (room.paused.by === uid ? 'You' : room.paused.name || 'A player') : null,
            onPause: (on) => {
              const name = players.find((p) => p.uid === uid)?.name ?? 'A player'
              void setPaused(room.code, on ? { uid, name } : null).catch(() => {})
            },
            uid,
            chat: room.chat,
            onChat: (text) => void sendChat(room.code, uid, text).catch(() => {}),
          }}
          onChange={(next) => {
            setMine(next)
            void sendState(room.code, shown.seq, next)
              // Saved or refused, the room now has the real state: stop showing this copy.
              .catch(() => {})
              .finally(() => setMine((cur) => (cur === next ? null : cur)))
          }}
          onExit={() => void leave()}
        />
      )
    }
    if (room.state) return <Centered onBack={leave}>That game has already started without you.</Centered>
    if (!myColor) return <Centered onBack={leave}>You no longer have a seat in this room.</Centered>
    return <Lobby room={room} uid={uid} myColor={myColor} host={host} onLeave={() => void leave()} />
  }

  // ---- Joining with a code ----
  if (asking && working) return <Waiting title="Joining" text={`Finding your seat in room ${typed}`} />
  if (asking)
    return (
      <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-5 px-5 py-7">
        <Header title="Join a friend" back="Back" onBack={() => void leave()} />
        <form
          className="game-panel grid gap-3 px-5 py-5"
          onSubmit={(e) => {
            e.preventDefault()
            void join(typed)
          }}
        >
          <label htmlFor="room-code" className="text-center font-semibold text-muted-foreground">
            Type the room code your friend sent you
          </label>
          <input
            id="room-code"
            value={typed}
            onChange={(e) => setTyped(cleanCode(e.target.value))}
            placeholder="CODE"
            autoCapitalize="characters"
            autoComplete="off"
            autoFocus
            className="h-14 min-w-0 rounded-2xl border-[3px] border-[#ecdcc0] bg-white px-3 text-center font-display text-3xl tracking-[0.3em] outline-none focus:border-[#d9c39b]"
          />
          <Button type="submit" variant="play" size="game" disabled={!uid || typed.length !== CODE_LENGTH}>
            Join
          </Button>
        </form>
        <ErrorNote error={error} />
      </main>
    )

  // ---- Signing in / making the room ----
  return error ? <Centered onBack={() => void leave()}>{error}</Centered> : create ? (
    <Waiting title="Making your room" text="Setting up a table for you and your friends" />
  ) : (
    <Waiting title="Joining" text={joinCode ? `Finding your seat in room ${cleanCode(joinCode)}` : 'Getting ready'} />
  )
}

type LobbyProps = { room: Room; uid: string; myColor: Color; host: boolean; onLeave: () => void }

/** Waiting room: the invite, who has joined, and the seat count. The game starts once every seat is taken. */
function Lobby({ room, uid, myColor, host, onLeave }: LobbyProps) {
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const seats = SEATS[room.count]
  const people = seats.filter((c) => room.seats[c]).length
  const full = people === seats.length

  const start = async () => {
    setError(null)
    try {
      await startGame(room)
    } catch (e) {
      setError(message(e))
    }
  }
  // Every seat taken: the host's phone starts the game by itself.
  const starting = useRef(false)
  useEffect(() => {
    if (!host || !full || starting.current) return
    starting.current = true
    void start().finally(() => (starting.current = false))
  }, [host, full]) // eslint-disable-line react-hooks/exhaustive-deps

  const invite = async () => {
    const url = roomLink(room.code)
    try {
      if (navigator.share) return void (await navigator.share({ title: 'Ludo Mela', text: `Play Ludo with me! Room ${room.code}`, url }))
      await navigator.clipboard.writeText(url)
      setCopied(true)
      setTimeout(() => setCopied(false), 1800)
    } catch {} // the share sheet was closed
  }
  // Fewer seats can't drop someone who already joined.
  const fits = (n: 2 | 3 | 4) => seats.every((c) => !room.seats[c] || SEATS[n].includes(c))

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-3 px-4 py-4">
      <Header title="Room" back="Leave room" onBack={onLeave} />

      <section className="game-panel grid gap-2 px-4 py-4 text-center">
        <p className="text-sm font-semibold text-muted-foreground">{host ? 'Send your friend the link' : 'Room code'}</p>
        <p className="font-display text-4xl tracking-[0.25em] text-foreground" aria-label={`Room code ${room.code.split('').join(' ')}`}>
          {room.code}
        </p>
        <Button variant={host && people < 2 ? 'play' : 'chunky'} size="lg" className="h-12 text-base" onClick={invite}>
          <HugeiconsIcon icon={copied ? Tick02Icon : 'share' in navigator ? Share08Icon : Copy01Icon} />
          {copied ? 'Link copied' : 'Invite a friend'}
        </Button>
      </section>

      <ul className="grid gap-2" aria-label="Seats">
        {seats.map((c, i) => {
          const seat = room.seats[c]
          const here = seat && room.online[seat.uid]
          return (
            <motion.li key={c} layout className="flex min-h-12 min-w-0 items-center gap-2.5 rounded-2xl border-[3px] bg-white px-2.5 py-1" style={{ borderColor: PALETTE[c].light }}>
              <span className={cn('size-9 shrink-0', !seat && 'opacity-40 grayscale')}>
                <Avatar color={c} seat={i + 1} />
              </span>
              {c === myColor && seat ? (
                <NameField code={room.code} color={c} name={seat.name} />
              ) : (
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate font-bold', !seat && 'text-muted-foreground')} style={{ color: seat ? PALETTE[c].dark : undefined }}>
                    {seat ? seat.name : 'Waiting for a friend…'}
                  </span>
                  {seat && (
                    <span className="block text-xs font-semibold text-muted-foreground">{room.host === seat.uid ? 'Host' : here ? 'Ready' : 'Offline'}</span>
                  )}
                </span>
              )}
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

      <div className="divide-y-2 divide-[#e9dcc6] rounded-2xl bg-secondary px-3">
        {host && (
          <div className="flex items-center justify-between gap-3 py-2">
            <span className="text-sm font-bold">Players</span>
            <div className="grid grid-cols-3 gap-2" role="radiogroup" aria-label="Number of players">
              {([2, 3, 4] as const).map((n) => (
                <Button
                  key={n}
                  type="button"
                  role="radio"
                  aria-checked={room.count === n}
                  variant={room.count === n ? 'dark' : 'chunky'}
                  className="h-9 w-11 font-display text-lg"
                  disabled={!fits(n)}
                  onClick={() => void setSeatCount(room.code, n).catch((e) => setError(message(e)))}
                >
                  {n}
                </Button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 py-2">
          <label htmlFor="room-arrows" className="text-sm font-bold">
            Arrow shortcuts
            <span className="block text-xs font-medium text-muted-foreground">
              {host ? 'Slide ahead on an arrow and roll again' : 'The host chooses this'}
            </span>
          </label>
          <Switch
            id="room-arrows"
            checked={room.rules.arrows}
            disabled={!host}
            onCheckedChange={(v) => void setRoomRules(room.code, { ...room.rules, arrows: v }).catch((e) => setError(message(e)))}
          />
        </div>
      </div>

      <p className="text-center text-sm font-semibold text-muted-foreground">
        {full ? 'Everyone is here. Starting…' : 'The game starts as soon as every seat is taken.'}
      </p>
      {host && people >= 2 && !full && (
        <Button variant="chunky" size="lg" className="h-12 text-base" onClick={() => void start()}>
          <HugeiconsIcon icon={PlayIcon} /> Start now, the computer plays {seats.length - people === 1 ? 'the empty seat' : `${seats.length - people} seats`}
        </Button>
      )}
      <ErrorNote error={error} />
    </main>
  )
}

/** Your own name in the lobby: tap to change it. Saved on this phone for next time. */
function NameField({ code, color, name }: { code: string; color: Color; name: string }) {
  const [value, setValue] = useState(name)
  useEffect(() => setValue(name), [name])
  const save = () => {
    const next = value.trim().slice(0, 14)
    if (!next || next === name) return setValue(name)
    localStorage.setItem(NAME_KEY, next)
    void renameSeat(code, color, next).catch(() => setValue(name))
  }
  return (
    <label className="flex min-w-0 flex-1 items-center gap-1.5">
      <span className="sr-only">Your name</span>
      <input
        value={value}
        maxLength={14}
        onChange={(e) => setValue(e.target.value)}
        onBlur={save}
        onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
        className="h-10 w-0 min-w-0 flex-1 rounded-xl border-2 border-dashed border-[#e4d0ad] bg-[#fffdf8] px-2 font-bold outline-none focus:border-solid focus:border-[#d9c39b]"
        style={{ color: PALETTE[color].dark }}
      />
      <span className="shrink-0 text-xs font-semibold text-muted-foreground">(you)</span>
      <HugeiconsIcon icon={Edit02Icon} size={16} className="shrink-0 text-muted-foreground" aria-hidden />
    </label>
  )
}

function Header({ title, back, onBack }: { title: string; back: string; onBack: () => void }) {
  return (
    <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
      <Button variant="chunky" size="round" onClick={onBack} aria-label={back}>
        <HugeiconsIcon icon={ArrowLeft01Icon} />
      </Button>
      <h1 className="text-center font-display text-3xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">{title}</h1>
      <span className="size-11" />
    </header>
  )
}

function ErrorNote({ error }: { error: string | null }) {
  if (!error) return null
  return (
    <p role="alert" className="rounded-2xl bg-[#fde3e5] px-4 py-3 text-center font-semibold text-[#9b1f2b]">
      {error}
    </p>
  )
}

/** Waiting on the network: the four tokens race around a rolling dice, like a lap of the board. */
function Waiting({ title, text }: { title: string; text: string }) {
  const [face, setFace] = useState(1)
  useEffect(() => {
    const id = setInterval(() => setFace((f) => (f % 6) + 1), 450)
    return () => clearInterval(id)
  }, [])
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center gap-8 px-5 text-center" role="status" aria-live="polite">
      <div className="relative size-56">
        {/* The lap: a dashed ring in the board's colors. */}
        <div className="absolute inset-6 rounded-full border-[3px] border-dashed border-[#e4d0ad]" />
        {COLORS.map((c, i) => (
          <motion.div
            key={c}
            className="absolute inset-0"
            initial={{ rotate: i * 90 }}
            animate={{ rotate: i * 90 + 360 }}
            transition={{ duration: 4, repeat: Infinity, ease: 'linear' }}
          >
            {/* Counter-rotate so each token stays upright while it runs the lap, with a little hop. */}
            <motion.div
              className="absolute top-1 left-1/2 -ml-5 h-12 w-10 drop-shadow-[0_4px_4px_rgba(46,31,22,0.25)]"
              initial={{ rotate: -i * 90 }}
              animate={{ rotate: -i * 90 - 360, y: [0, -8, 0] }}
              transition={{ rotate: { duration: 4, repeat: Infinity, ease: 'linear' }, y: { duration: 0.5, repeat: Infinity, delay: i * 0.12 } }}
            >
              <TokenArt color={c} />
            </motion.div>
          </motion.div>
        ))}
        <motion.div
          className="absolute inset-0 m-auto size-20 drop-shadow-[0_10px_14px_rgba(46,31,22,0.25)]"
          animate={{ rotate: [0, -12, 12, 0], scale: [1, 1.06, 1] }}
          transition={{ duration: 0.9, repeat: Infinity }}
        >
          <DiceFace value={face} />
        </motion.div>
      </div>
      <div>
        <h1 className="font-display text-4xl text-foreground [text-shadow:0_3px_0_#e4d0ad]">
          {title}
          {[0, 1, 2].map((d) => (
            <motion.span key={d} aria-hidden animate={{ opacity: [0.2, 1, 0.2] }} transition={{ duration: 1.2, repeat: Infinity, delay: d * 0.2 }}>
              .
            </motion.span>
          ))}
        </h1>
        <p className="mt-1 font-semibold text-muted-foreground">{text}</p>
      </div>
    </main>
  )
}

function Centered({ children, onBack }: { children: React.ReactNode; onBack?: () => void }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col items-center justify-center px-5 text-center font-semibold text-muted-foreground">
      {children}
      {onBack && (
        <Button variant="chunky" size="lg" className="mt-4 h-12 text-base" onClick={onBack}>
          <HugeiconsIcon icon={ArrowLeft01Icon} /> Back
        </Button>
      )}
    </main>
  )
}
