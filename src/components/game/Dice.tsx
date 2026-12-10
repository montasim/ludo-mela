import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { DiceFace } from '#/art/DiceFace'

type Props = { value: number | null; rolling: boolean; canRoll: boolean; onRoll: () => void; label: string }

/** First and last pause between faces while tumbling: quick at first, slowing as it settles. */
const FIRST_MS = 45
const SLOWDOWN = 1.22

export function Dice({ value, rolling, canRoll, onRoll, label }: Props) {
  const [face, setFace] = useState(value ?? 6) // the face shown while tumbling

  // While it tumbles, show a different face each time, slowing down like a real dice coming to rest.
  // It lands on the real number in the same frame the roll is decided, so it never shows a wrong one.
  useEffect(() => {
    if (!rolling) return
    let delay = FIRST_MS
    let t: ReturnType<typeof setTimeout>
    const tick = () => {
      setFace((f) => {
        let n = f
        while (n === f) n = 1 + Math.floor(Math.random() * 6)
        return n
      })
      delay *= SLOWDOWN
      t = setTimeout(tick, delay)
    }
    tick()
    return () => clearTimeout(t)
  }, [rolling, value])

  return (
    <motion.button
      type="button"
      onClick={onRoll}
      disabled={!canRoll}
      aria-label={canRoll ? `Roll the dice for ${label}` : `Dice shows ${value ?? 'nothing yet'}`}
      className="size-full rounded-[22%] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-default"
      // Named states, so a re-render never restarts an animation halfway.
      variants={{
        ready: { rotate: [0, -6, 6, 0], scale: [1, 1.06, 1], transition: { duration: 1.2, repeat: Infinity } },
        idle: { rotate: 0, scale: 1, transition: { duration: 0.2 } },
      }}
      animate={canRoll && !rolling ? 'ready' : 'idle'}
      whileTap={canRoll ? { scale: 0.9 } : undefined}
    >
      <motion.div
        className="size-full"
        // Two full turns end where they started, so landing needs no spin back.
        variants={{
          roll: { rotate: [0, 260, 520, 720], y: [0, -16, -6, 0], scale: [1, 1.14, 1.04, 1], transition: { duration: 0.62, ease: 'easeOut' } },
          rest: { rotate: 720, y: 0, scale: 1, transition: { type: 'spring', stiffness: 500, damping: 14 } },
        }}
        initial={false}
        animate={rolling ? 'roll' : 'rest'}
      >
        {/* At rest the real number shows straight away, not a frame later. */}
        <DiceFace value={rolling ? face : (value ?? face)} />
      </motion.div>
    </motion.button>
  )
}
