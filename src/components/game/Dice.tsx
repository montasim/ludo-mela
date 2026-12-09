import { motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { DiceFace } from '#/art/DiceFace'

type Props = { value: number | null; rolling: boolean; canRoll: boolean; onRoll: () => void; label: string }

export function Dice({ value, rolling, canRoll, onRoll, label }: Props) {
  const [face, setFace] = useState(value ?? 6)

  // Flicker random faces while the dice tumbles.
  useEffect(() => {
    if (!rolling) return void (value && setFace(value))
    const id = setInterval(() => setFace(1 + Math.floor(Math.random() * 6)), 70)
    return () => clearInterval(id)
  }, [rolling, value])

  return (
    <motion.button
      type="button"
      onClick={onRoll}
      disabled={!canRoll}
      aria-label={canRoll ? `Roll the dice for ${label}` : `Dice shows ${value ?? 'nothing yet'}`}
      className="size-full rounded-[22%] focus-visible:outline-4 focus-visible:outline-offset-2 focus-visible:outline-amber-500 disabled:cursor-default"
      animate={
        rolling
          ? { rotate: [0, 200, 400, 720], scale: [1, 1.2, 0.9, 1], y: [0, -14, 0, 0] }
          : canRoll
            ? { rotate: [0, -6, 6, 0], scale: [1, 1.06, 1] }
            : { rotate: 0, scale: 1 }
      }
      transition={rolling ? { duration: 0.6, ease: 'easeOut' } : canRoll ? { duration: 1.2, repeat: Infinity } : { duration: 0.2 }}
      whileTap={canRoll ? { scale: 0.9 } : undefined}
    >
      <DiceFace value={face} />
    </motion.button>
  )
}
