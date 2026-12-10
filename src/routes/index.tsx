import { createFileRoute } from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Game } from '#/components/game/Game'
import { Setup } from '#/components/game/Setup'
import { Splash } from '#/components/game/Splash'
import { newGame, type GameState } from '#/game/engine'
import { getRules } from '#/game/settings'
import { ROOM_KEY } from '#/online/stored'

export const Route = createFileRoute('/')({ component: Home })

// Online play (and Firebase with it) only loads when someone opens it.
const Online = lazy(() => import('#/components/game/Online').then((m) => ({ default: m.Online })))

const SAVE_KEY = 'ludo-mela:game'

function loadSaved(): GameState | null {
  try {
    const s = JSON.parse(localStorage.getItem(SAVE_KEY) ?? 'null') as GameState | null
    return s?.players?.length && s.phase !== 'over' ? s : null
  } catch {
    return null
  }
}

/** The splash plays once per app open, not every time Home mounts (e.g. back from Settings). Only set in the browser. */
let splashDone = false

function Home() {
  const [game, setGame] = useState<GameState | null>(null)
  const [saved, setSaved] = useState<GameState | null>(null)
  const [loading, setLoading] = useState(!splashDone)
  /** This phone's online game in progress, to go back to. */
  const [room, setRoom] = useState<string | null>(null)
  /** Online screen: `create` makes a room at once, `code` joins one (from an invite link, ?room=CODE). */
  const [online, setOnline] = useState<{ create?: boolean; code?: string } | null>(null)

  // localStorage and the address only exist in the browser, so read them after the first render.
  useEffect(() => {
    setSaved(loadSaved())
    setRoom(localStorage.getItem(ROOM_KEY))
    const code = new URLSearchParams(location.search).get('room')
    if (code) setOnline({ code })
  }, [])
  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game))
  }, [game])

  const splash = <AnimatePresence>{loading && <Splash
        onDone={() => {
          splashDone = true
          setLoading(false)
        }}
      />}</AnimatePresence>

  if (online)
    return (
      <>
        {splash}
        <Suspense fallback={null}>
          <Online
            create={online.create}
            joinCode={online.code}
            onExit={() => {
              setRoom(localStorage.getItem(ROOM_KEY))
              setOnline(null)
            }}
          />
        </Suspense>
      </>
    )

  if (!game)
    return (
      <>
        {splash}
        <Setup
          onStart={(players) => setGame(newGame(players, getRules()))}
          onResume={saved ? () => setGame(saved) : undefined}
          onOnline={() => setOnline({ create: true })}
          onJoinCode={() => setOnline({})}
          onResumeOnline={room ? () => setOnline({ code: room }) : undefined}
        />
      </>
    )

  return (
    <Game
      state={game}
      onChange={setGame}
      onExit={() => {
        setSaved(loadSaved())
        setGame(null)
      }}
    />
  )
}
