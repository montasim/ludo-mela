import { createFileRoute } from '@tanstack/react-router'
import { AnimatePresence } from 'motion/react'
import { useEffect, useState } from 'react'
import { Game } from '#/components/game/Game'
import { Setup } from '#/components/game/Setup'
import { Splash } from '#/components/game/Splash'
import { newGame, type GameState } from '#/game/engine'
import { getRules } from '#/game/settings'

export const Route = createFileRoute('/')({ component: Home })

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

  // localStorage only exists in the browser, so read it after the first render.
  useEffect(() => setSaved(loadSaved()), [])
  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game))
  }, [game])

  const splash = <AnimatePresence>{loading && <Splash onDone={() => setLoading(false)} />}</AnimatePresence>

  if (!game)
    return (
      <>
        {splash}
        <Setup onStart={(players) => setGame(newGame(players, getRules()))} onResume={saved ? () => setGame(saved) : undefined} />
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
