import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useState } from 'react'
import { Game } from '#/components/game/Game'
import { Setup } from '#/components/game/Setup'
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

  // localStorage only exists in the browser, so read it after the first render.
  useEffect(() => setSaved(loadSaved()), [])
  useEffect(() => {
    if (game) localStorage.setItem(SAVE_KEY, JSON.stringify(game))
  }, [game])

  if (!game)
    return <Setup onStart={(players) => setGame(newGame(players, getRules()))} onResume={saved ? () => setGame(saved) : undefined} />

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
