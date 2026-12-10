import { ArrowLeft01Icon, ArrowUpRight01Icon, CodeIcon, FavouriteIcon, InformationCircleIcon, PaintBrush01Icon, VolumeHighIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Link, createFileRoute } from '@tanstack/react-router'
import { SoundControls } from '#/components/game/SoundControls'
import { ThemePicker } from '#/components/game/ThemePicker'
import { Button } from '#/components/ui/button'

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

      <section className="game-panel relative px-5 pt-8 pb-5" aria-labelledby="theme-heading">
        <h2 id="theme-heading" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={PaintBrush01Icon} size={18} /> Themes
        </h2>
        <ThemePicker />
      </section>

      <section className="game-panel relative grid gap-4 px-5 pt-8 pb-5" aria-labelledby="about-heading">
        <h2 id="about-heading" className="ribbon absolute -top-4 left-1/2 -translate-x-1/2">
          <HugeiconsIcon icon={InformationCircleIcon} size={18} /> About
        </h2>
        <a
          href="https://montasim.dev"
          target="_blank"
          rel="noopener noreferrer"
          className="group flex items-center gap-3 rounded-2xl bg-secondary px-3 py-2.5"
        >
          <span className="grid size-10 shrink-0 place-items-center rounded-full bg-foreground text-background">
            <HugeiconsIcon icon={CodeIcon} size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-semibold text-muted-foreground">Made by</span>
            <span className="block font-display text-lg leading-tight group-hover:underline">Montasim</span>
          </span>
          <HugeiconsIcon icon={ArrowUpRight01Icon} size={20} className="shrink-0 text-muted-foreground" aria-label="Opens montasim.dev" />
        </a>
        <Button variant="chunky" size="lg" className="h-12 text-base" asChild>
          <a href="https://www.supportkori.com/montasim" target="_blank" rel="noopener noreferrer">
            <HugeiconsIcon icon={FavouriteIcon} className="text-[#d93f4c]" /> Support the developer
          </a>
        </Button>
      </section>
    </main>
  )
}
