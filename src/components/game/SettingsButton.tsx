import { Cancel01Icon, PaintBrush01Icon, Settings02Icon, VolumeHighIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { Button } from '#/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '#/components/ui/dialog'
import { SoundControls } from './SoundControls'
import { ThemePicker } from './ThemePicker'

/** Gear button in the game header: sound and themes, changed without leaving the game. */
export function SettingsButton() {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="chunky" size="round" aria-label="Settings">
          <HugeiconsIcon icon={Settings02Icon} />
        </Button>
      </DialogTrigger>
      <DialogContent
        showCloseButton={false}
        className="game-panel flex max-h-[86dvh] max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-visible rounded-[1.75rem] border-[3px] border-[#f0e3cc] p-0 pt-9 sm:max-w-sm"
      >
        <DialogTitle className="ribbon absolute -top-5 left-1/2 -translate-x-1/2 text-xl">Settings</DialogTitle>
        <DialogDescription className="sr-only">Sound and themes for this device</DialogDescription>
        <DialogClose asChild>
          <Button variant="chunky" size="round" className="absolute -top-4 -right-2 size-10" aria-label="Close">
            <HugeiconsIcon icon={Cancel01Icon} />
          </Button>
        </DialogClose>
        <div className="grid gap-5 overflow-y-auto px-5 pb-5">
          <section className="grid gap-3">
            <h3 className="flex items-center gap-1.5 font-display text-lg text-muted-foreground">
              <HugeiconsIcon icon={VolumeHighIcon} size={18} /> Sound
            </h3>
            <SoundControls />
          </section>
          <section className="grid gap-3 border-t-2 border-[#f0e3cc] pt-4">
            <h3 className="flex items-center gap-1.5 font-display text-lg text-muted-foreground">
              <HugeiconsIcon icon={PaintBrush01Icon} size={18} /> Themes
            </h3>
            <ThemePicker />
          </section>
        </div>
      </DialogContent>
    </Dialog>
  )
}
