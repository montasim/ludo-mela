import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { DiceFace } from '#/art/DiceFace'
import { TokenArt } from '#/art/TokenArt'
import { diceDownloads } from '#/art/sounds'
import { COLORS } from '#/game/board'

/** Shortest time on screen, so the bar fills smoothly instead of flashing past on a fast connection. */
const MIN_MS = 1400

const TIPS = [
  'Roll a 6 to bring a token out of your yard.',
  'Stars are safe: nobody can capture you there.',
  'Land on a rival to send them home.',
  'Arrow tails are shortcuts. Land right on one!',
  'Pause any time: your game is saved.',
]

/** Loading screen: pawns hop while the fonts and sounds download; then it hands over to the app. */
export function Splash({ onDone }: { onDone: () => void }) {
  const [loaded, setLoaded] = useState(0)
  const [elapsed, setElapsed] = useState(0)
  const [tip, setTip] = useState(TIPS[0])
  const tasks = 1 + diceDownloads.length

  useEffect(() => {
    // A failed download still counts as done: the game has fallback sounds.
    setTip(TIPS[Math.floor(Math.random() * TIPS.length)]) // after mount, so the server and browser render the same first frame
    const count = () => setLoaded((n) => n + 1)
    ;[document.fonts.ready, ...diceDownloads].forEach((t) => t.then(count, count))
    const start = performance.now()
    const id = setInterval(() => setElapsed(performance.now() - start), 50)
    return () => clearInterval(id)
  }, [])

  // Show the slower of real progress and the minimum time.
  const progress = Math.min(loaded / tasks, elapsed / MIN_MS, 1)
  useEffect(() => {
    if (progress < 1) return
    const id = setTimeout(onDone, 250)
    return () => clearTimeout(id)
  }, [progress >= 1]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div
      className="fixed inset-0 z-[70] flex flex-col items-center justify-center gap-6 bg-background px-8"
      exit={{ opacity: 0, scale: 1.04 }}
      transition={{ duration: 0.35 }}
      role="progressbar"
      aria-label="Loading Ludo Mela"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(progress * 100)}
    >
      <div className="relative flex flex-col items-center">
        <motion.div
          className="size-24 drop-shadow-[0_10px_14px_rgba(46,31,22,0.25)]"
          animate={{ rotate: [0, 90, 180, 270, 360], y: [0, -18, 0, -18, 0] }}
          transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
        >
          <DiceFace value={6} />
        </motion.div>
        <div className="mt-5 flex gap-3">
          {COLORS.map((c, i) => (
            <motion.div
              key={c}
              className="h-14 w-11"
              animate={{ y: [0, -16, 0] }}
              transition={{ duration: 0.6, repeat: Infinity, repeatDelay: 0.6, delay: i * 0.15, ease: 'easeOut' }}
            >
              <TokenArt color={c} />
            </motion.div>
          ))}
        </div>
      </div>

      <div className="text-center">
        <h1 className="font-display text-5xl text-foreground [text-shadow:0_3px_0_#e4d0ad]">Ludo Mela</h1>
        <p className="mt-1 font-semibold text-muted-foreground">Roll, race and capture with friends</p>
      </div>

      <div className="w-full max-w-xs">
        <div className="mb-1.5 text-center font-display text-lg text-foreground">Loading… {Math.round(progress * 100)}%</div>
        <div className="h-5 overflow-hidden rounded-full border-[3px] border-[#e4d0ad] bg-white p-0.5 shadow-[0_3px_0_#e0caa5]">
          <div
            className="h-full rounded-full bg-[#22a35a] transition-[width] duration-150 ease-linear"
            style={{
              width: `${Math.max(6, progress * 100)}%`,
              backgroundImage: 'repeating-linear-gradient(-45deg, rgba(255,255,255,0.28) 0 6px, transparent 6px 12px)',
            }}
          />
        </div>
        <p className="mt-4 text-center text-sm font-semibold text-muted-foreground">Tip: {tip}</p>
      </div>
    </motion.div>
  )
}
