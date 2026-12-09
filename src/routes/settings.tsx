import { ArrowLeft01Icon, MusicNote01Icon, PlayIcon, VolumeHighIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { PALETTE } from '#/art/palette'
import { SOUND_LIST } from '#/art/sounds'
import { SoundControls } from '#/components/game/SoundControls'
import { Button } from '#/components/ui/button'
import { COLORS } from '#/game/board'

export const Route = createFileRoute('/settings')({
  head: () => ({ meta: [{ title: 'Settings · Ludo Mela' }] }),
  component: SettingsPage,
})

function SettingsPage() {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col gap-7 px-5 py-4">
      <header className="grid grid-cols-[auto_1fr_auto] items-center gap-2">
        <Button variant="chunky" size="round" asChild>
          <Link to="/" aria-label="Back to home">
            <HugeiconsIcon icon={ArrowLeft01Icon} />
          </Link>
        </Button>
        <h1 className="text-center font-display text-3xl text-foreground [text-shadow:0_2px_0_#e4d0ad]">Settings</h1>
        <span className="size-11" aria-hidden />
      </header>

      <section className="game-panel relative px-5 pt-8 pb-5" aria-labelledby="settings-heading">
        <h2 id="settings-heading" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={VolumeHighIcon} size={18} /> Sound
        </h2>
        <SoundControls />
      </section>

      <section className="game-panel relative px-4 pt-8 pb-4" aria-labelledby="test-heading">
        <h2 id="test-heading" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={MusicNote01Icon} size={18} /> Tap to listen
        </h2>
        <ul className="grid auto-rows-fr grid-cols-2 gap-3">
          {SOUND_LIST.map((s, i) => {
            const p = PALETTE[COLORS[i % 4]]
            return (
              <li key={s.label} className="flex">
                <Button variant="chunky" className="h-auto min-h-14 w-full justify-start gap-2.5 px-2.5 py-2.5 text-left text-sm whitespace-normal" onClick={s.play}>
                  <span className="grid size-8 shrink-0 place-items-center rounded-full shadow-[0_2px_0_rgba(0,0,0,0.18)]" style={{ background: p.base, color: p.ink }}>
                    <HugeiconsIcon icon={PlayIcon} size={14} />
                  </span>
                  <span className="leading-tight">{s.label}</span>
                </Button>
              </li>
            )
          })}
        </ul>
      </section>
    </main>
  )
}
