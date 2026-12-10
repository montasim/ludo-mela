import { ArrowRight01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { motion } from 'motion/react'
import { useEffect, useLayoutEffect, useState } from 'react'
import { PALETTE } from '#/art/palette'
import { TokenArt } from '#/art/TokenArt'
import { Button } from '#/components/ui/button'
import { TRACK, YARD_ORIGIN, type Color } from '#/game/board'

const DONE_KEY = 'ludo-mela:tour-done'

/** True until the tour has been shown once on this device (finished, skipped or left halfway). */
export function tourPending() {
  try {
    return localStorage.getItem(DONE_KEY) !== '1'
  } catch {
    return false
  }
}

type Rect = { left: number; top: number; width: number; height: number }

/** Screen rectangle of a block of board squares (row, col, rows, cols on the 15×15 grid). */
function cells(r: number, c: number, h = 1, w = 1): Rect | null {
  const b = document.querySelector('[data-tour="board"]')?.getBoundingClientRect()
  if (!b) return null
  const s = b.width / 15
  return { left: b.left + c * s, top: b.top + r * s, width: w * s, height: h * s }
}

function element(name: string): Rect | null {
  return document.querySelector(`[data-tour="${name}"]`)?.getBoundingClientRect() ?? null
}

type Step = { title: string; text: string; target?: () => Rect | null }

function steps(color: Color, arrows: boolean): Step[] {
  const [yr, yc] = YARD_ORIGIN[color]
  const [sr, sc] = TRACK[8]
  const [ar, ac] = TRACK[4]
  const [br, bc] = TRACK[5]
  return [
    { title: 'Roll the dice', text: 'The dice sits next to whoever’s turn it is. Tap it to roll.', target: () => element('dice') },
    { title: 'Leave your yard', text: 'Roll a 6 to bring a token out. A 6 also rolls again, then you move with each dice.', target: () => cells(yr, yc, 6, 6) },
    { title: 'Stars are safe', text: 'Nobody can capture a token standing on a star or a start square.', target: () => cells(sr, sc) },
    ...(arrows
      ? [{ title: 'Arrow shortcuts', text: 'Land exactly on an arrow’s tail to jump to its head, then roll again.', target: () => cells(Math.min(ar, br), Math.min(ac, bc), Math.abs(ar - br) + 1, Math.abs(ac - bc) + 1) }]
      : []),
    { title: 'Capture and race home', text: 'Land on a rival to send them back to their yard. First to get all four tokens to the middle wins.', target: () => cells(6, 6, 3, 3) },
    { title: 'Mind the clock', text: 'After the first roll, each turn has 40 seconds. Tap here to pause any time.', target: () => element('pause') },
  ]
}

type Props = { color: Color; arrows: boolean; onClose: () => void }

/** First-game walkthrough: a welcome card, then a spotlight on each part of the screen. */
export function Tour({ color, arrows, onClose }: Props) {
  const list = steps(color, arrows)
  const [i, setI] = useState(-1) // -1: the welcome card
  const [rect, setRect] = useState<Rect | null>(null)
  const step = list[i]

  // Measure the spotlight target now and whenever the window changes size.
  useLayoutEffect(() => {
    const measure = () => setRect(step?.target?.() ?? null)
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [i]) // eslint-disable-line react-hooks/exhaustive-deps

  // Seen once is enough: mark it done as soon as it opens, so leaving halfway doesn't bring it back.
  useEffect(() => {
    try {
      localStorage.setItem(DONE_KEY, '1')
    } catch {}
  }, [])
  const finish = onClose
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && finish()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }) // eslint-disable-line react-hooks/exhaustive-deps

  const last = i === list.length - 1
  const pad = 6
  const vw = typeof window === 'undefined' ? 400 : window.innerWidth
  const vh = typeof window === 'undefined' ? 800 : window.innerHeight
  const cardW = Math.min(320, vw - 24)
  const below = rect ? rect.top + rect.height + 200 < vh : true
  const cardStyle = rect
    ? {
        width: cardW,
        left: Math.max(12, Math.min(vw - cardW - 12, rect.left + rect.width / 2 - cardW / 2)),
        ...(below ? { top: rect.top + rect.height + pad + 14 } : { bottom: vh - rect.top + pad + 14 }),
      }
    : { width: cardW, left: (vw - cardW) / 2, top: '50%', transform: 'translateY(-50%)' }

  return (
    <div className="fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {/* The dim layer is the spotlight's huge shadow, so the target stays bright and clicks are blocked. */}
      {rect ? (
        <motion.div
          className="absolute rounded-2xl ring-4 ring-white/90"
          initial={false}
          animate={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
          transition={{ type: 'spring', stiffness: 260, damping: 28 }}
          style={{ boxShadow: '0 0 0 200vmax rgba(33,22,14,0.62)' }}
        />
      ) : (
        <div className="absolute inset-0 bg-[rgba(33,22,14,0.62)]" />
      )}

        <motion.div
          key={i}
          className="game-panel absolute z-10 rounded-[1.5rem] border-[3px] border-[#f0e3cc] p-5 text-center"
          style={cardStyle}
          initial={{ opacity: 0, scale: 0.92, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
        >
          {i < 0 ? (
            <>
              <motion.div
                className="mx-auto -mt-14 mb-2 h-20 w-16"
                animate={{ y: [0, -8, 0], rotate: [0, -6, 6, 0] }}
                transition={{ duration: 1.6, repeat: Infinity }}
              >
                <TokenArt color={color} />
              </motion.div>
              <h2 id="tour-title" className="font-display text-2xl" style={{ color: PALETTE[color].dark }}>
                Let’s learn Ludo Mela!
              </h2>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">A quick tour of the board. It takes about 30 seconds.</p>
              <div className="mt-4 grid grid-cols-2 gap-3">
                <Button variant="chunky" size="lg" className="h-12 text-base" onClick={finish}>
                  Skip
                </Button>
                <Button variant="play" size="lg" className="h-12 text-base" onClick={() => setI(0)} autoFocus>
                  Show me
                </Button>
              </div>
            </>
          ) : (
            <>
              <div className="mb-1 text-xs font-bold tracking-wide text-muted-foreground uppercase">
                {i + 1} of {list.length}
              </div>
              <h2 id="tour-title" className="font-display text-xl">
                {step.title}
              </h2>
              <p className="mt-1 text-sm font-semibold text-muted-foreground">{step.text}</p>
              <div className="mt-4 flex items-center justify-between gap-3">
                <button type="button" className="px-2 text-sm font-bold text-muted-foreground underline-offset-4 hover:underline" onClick={finish}>
                  Skip tour
                </button>
                <Button variant="play" size="lg" className="h-11 px-5 text-base" onClick={() => (last ? finish() : setI(i + 1))} autoFocus>
                  {last ? 'Let’s play!' : 'Next'} {!last && <HugeiconsIcon icon={ArrowRight01Icon} />}
                </Button>
              </div>
            </>
          )}
        </motion.div>
    </div>
  )
}
