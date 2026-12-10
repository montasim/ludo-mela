import { createFileRoute } from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Game } from '#/components/game/Game'
import { Setup } from '#/components/game/Setup'
import { Splash } from '#/components/game/Splash'
import { newGame, type GameState } from '#/game/engine'
import { getRules } from '#/game/settings'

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

function Home() {
  const [game, setGame] = useState<GameState | null>(null)
  const [saved, setSaved] = useState<GameState | null>(null)
  const [loading, setLoading] = useState(true)
  /** Online screen; `code` when opened from an invite link (?room=CODE). */
  const [online, setOnline] = useState<{ code?: string } | null>(null)

  // localStorage and the address only exist in the browser, so read them after the first render.
  useEffect(() => {
    setSaved(loadSaved())
    const code = new URLSearchParams(location.search).get('room')
    if (code) setOnline({ code })
  }, [])
  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game))
  }, [game])

  const splash = <AnimatePresence>{loading && <Splash onDone={() => setLoading(false)} />}</AnimatePresence>

  if (online)
    return (
      <>
        {splash}
        <Suspense fallback={null}>
          <Online joinCode={online.code} onExit={() => setOnline(null)} />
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
          onOnline={() => setOnline({})}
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
