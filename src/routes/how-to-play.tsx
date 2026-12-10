import { ArrowLeft01Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { RuleList } from '#/components/game/HowToPlay'
import { Button } from '#/components/ui/button'

export const Route = createFileRoute('/how-to-play')({
  head: () => ({ meta: [{ title: 'How to play · Ludo Mela' }] }),
  component: HowToPlayPage,
})

function HowToPlayPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-4 px-5 py-4">
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Button variant="chunky" size="round" asChild>
          <Link to="/" aria-label="Back to home">
            <HugeiconsIcon icon={ArrowLeft01Icon} />
          </Link>
        </Button>
        <h1 className="text-center font-display text-3xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">How to play</h1>
        <span className="size-11" aria-hidden />
      </header>
      <p className="text-center font-semibold text-muted-foreground">When your yard glows, it's your turn: tap the dice!</p>
      <RuleList className="pt-2" />
    </main>
  )
}
