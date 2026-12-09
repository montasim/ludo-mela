import { VolumeHighIcon, VolumeLowIcon, VolumeOffIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { useEffect, useState } from 'react'
import { sfx, updateSoundSettings, useSoundSettings } from '#/art/sounds'
import { Button } from '#/components/ui/button'
import { Popover, PopoverContent, PopoverTrigger } from '#/components/ui/popover'
import { Slider } from '#/components/ui/slider'
import { Switch } from '#/components/ui/switch'

export const volumeIcon = (v: number) => (v === 0 ? VolumeOffIcon : v < 0.5 ? VolumeLowIcon : VolumeHighIcon)

/** Volume slider + vibration switch. */
export function SoundControls() {
  const { volume, vibrate } = useSoundSettings()
  // Vibration only exists on some phones (Android browsers; not iPhone), so check after load.
  const [canVibrate, setCanVibrate] = useState(true)
  useEffect(() => setCanVibrate('vibrate' in navigator), [])

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <div className="flex items-center justify-between font-bold">
          <label id="volume-label">Volume</label>
          <span className="rounded-full bg-secondary px-2.5 py-0.5 font-display text-sm tabular-nums">{Math.round(volume * 100)}%</span>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="chunky"
            size="round"
            className="size-10 shrink-0"
            aria-label={volume ? 'Mute' : 'Unmute'}
            onClick={() => updateSoundSettings({ volume: volume ? 0 : 0.7 })}
          >
            <HugeiconsIcon icon={volumeIcon(volume)} size={18} />
          </Button>
          <Slider
            aria-labelledby="volume-label"
            min={0}
            max={100}
            step={5}
            value={[Math.round(volume * 100)]}
            onValueChange={([v]) => updateSoundSettings({ volume: v / 100 })}
            onValueCommit={() => sfx.turn()}
          />
        </div>
      </div>
      <div className="flex items-center justify-between gap-3">
        <label htmlFor="vibrate" className="font-bold">
          Vibrate on capture & win
          {!canVibrate && <span className="block text-xs font-normal text-muted-foreground">Not supported on this device</span>}
        </label>
        <Switch id="vibrate" checked={vibrate && canVibrate} disabled={!canVibrate} onCheckedChange={(v) => updateSoundSettings({ vibrate: v })} />
      </div>
    </div>
  )
}

/** Speaker button that opens the sound settings. */
export function SoundButton() {
  const { volume } = useSoundSettings()
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="chunky" size="round" aria-label="Sound settings">
          <HugeiconsIcon icon={volumeIcon(volume)} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="game-panel w-72 rounded-[1.5rem] border-[3px] border-[#f0e3cc] p-5">
        <SoundControls />
      </PopoverContent>
    </Popover>
  )
}
