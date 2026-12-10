import { BoxingGlove01Icon, Cancel01Icon, HelpCircleIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import type { ReactNode } from 'react'
import { DiceFace } from '#/art/DiceFace'
import { PALETTE } from '#/art/palette'
import { TokenArt } from '#/art/TokenArt'
import { Button } from '#/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '#/components/ui/dialog'
import { COLORS } from '#/game/board'

const Star = () => (
  <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
    <rect width="20" height="20" rx="4" fill="#fff" stroke="#ece2d1" />
    <polygon points="10,3 12,8 17.5,8 13,11.5 14.8,17 10,13.7 5.2,17 7,11.5 2.5,8 8,8" fill="#d4a23a" />
  </svg>
)

const Home = () => (
  <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
    {(['red', 'green', 'yellow', 'blue'] as const).map((c, i) => (
      <polygon key={c} points={['0,0 10,10 0,20', '0,0 20,0 10,10', '20,0 20,20 10,10', '0,20 10,10 20,20'][i]} fill={PALETTE[c].base} stroke="#fff" />
    ))}
  </svg>
)

// Each rule matches what src/game/engine.ts actually does.
const RULES: { art: ReactNode; title: string; text: string }[] = [
  { art: <Home />, title: 'Goal', text: 'Be the first to bring all 4 of your tokens to the center.' },
  { art: <DiceFace value={6} />, title: 'Roll a 6 to start', text: 'A token can only leave your yard when you roll a 6. It lands on your colored start square.' },
  { art: <TokenArt color="green" />, title: 'Race around', text: 'Tokens move clockwise by the number rolled, then turn into your own colored lane toward the center. You need the exact number to finish.' },
  {
    art: (
      <span className="grid size-full place-items-center rounded-full bg-foreground text-background">
        <HugeiconsIcon icon={BoxingGlove01Icon} className="size-[65%]" />
      </span>
    ),
    title: 'Capture',
    text: 'Land exactly on an opponent and they go back to their yard. A dashed ghost shows where each token would land; a glove means that move captures.',
  },
  { art: <Star />, title: 'Safe squares', text: 'Nobody can be captured on a star or on a colored start square.' },
  {
    art: (
      <svg viewBox="0 0 20 20" className="size-full" aria-hidden>
        <path d="M 5 16 L 5 8 A 5 5 0 0 1 15 8 L 15 13" fill="none" stroke="#9a8a74" strokeWidth="1.6" strokeLinecap="round" />
        <polygon points="11.6,12 18.4,12 15,17.5" fill="#9a8a74" />
      </svg>
    ),
    title: 'Arrow shortcuts',
    text: 'Land exactly on the tail of an arrow and your token slides to its head, then you roll again. A rounded arrow only works for the color whose lane it leads into. You can switch this off on the home screen.',
  },
  { art: <DiceFace value={3} />, title: 'Roll again', text: 'A 6 lets you roll again straight away; when you stop rolling, move with each of your dice. Capturing, an arrow shortcut, or bringing a token home earns another roll. But three 6s in a row and you lose your turn!' },
]

/** "How to play" button that opens the illustrated rules as a game-style card. `compact` shows just the icon. */
export function HowToPlay({ compact = false }: { compact?: boolean }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        {compact ? (
          <Button variant="chunky" size="round" aria-label="How to play">
            <HugeiconsIcon icon={HelpCircleIcon} />
          </Button>
        ) : (
          <Button variant="chunky" size="lg" className="h-12 text-base">
            <HugeiconsIcon icon={HelpCircleIcon} /> How to play
          </Button>
        )}
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="game-panel flex max-h-[86dvh] max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-visible rounded-[1.75rem] border-[3px] border-[#f0e3cc] p-0 pt-9 sm:max-w-md"
      >
        <DialogTitle className="ribbon absolute -top-5 left-1/2 -translate-x-1/2 text-xl">How to play</DialogTitle>
        <DialogClose asChild>
          <Button variant="chunky" size="round" className="absolute -top-4 -right-2 size-10" aria-label="Close">
            <HugeiconsIcon icon={Cancel01Icon} />
          </Button>
        </DialogClose>
        <DialogDescription className="px-6 text-center font-semibold text-muted-foreground">
          Pass the phone around. When your yard glows, it's your turn: tap the dice!
        </DialogDescription>

        <ol className="mt-3 space-y-3.5 overflow-y-auto px-4 pt-2 pb-4">
          {RULES.map((r, i) => {
            const p = PALETTE[COLORS[i % 4]]
            return (
              <li key={r.title} className="relative flex items-start gap-3 rounded-2xl border-2 p-3 pl-4" style={{ background: `${p.light}99`, borderColor: p.light }}>
                <span
                  className="absolute -top-2 -left-1.5 grid size-6 place-items-center rounded-full font-display text-sm shadow-[0_2px_0_rgba(0,0,0,0.18)]"
                  style={{ background: p.base, color: p.ink }}
                  aria-hidden
                >
                  {i + 1}
                </span>
                <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-white p-1.5 shadow-[0_3px_0_rgba(46,31,22,0.1)]">{r.art}</span>
                <div>
                  <h3 className="font-display text-lg leading-tight" style={{ color: p.dark }}>
                    {r.title}
                  </h3>
                  <p className="mt-0.5 text-sm font-medium text-foreground/75">{r.text}</p>
                </div>
              </li>
            )
          })}
        </ol>

        <div className="border-t-2 border-[#f0e3cc] p-4">
          <DialogClose asChild>
            <Button variant="play" size="lg" className="h-12 w-full text-lg">
              Got it!
            </Button>
          </DialogClose>
        </div>
      </DialogContent>
    </Dialog>
  )
}
