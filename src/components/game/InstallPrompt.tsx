import { Cancel01Icon, Download04Icon, Share08Icon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useState } from 'react'
import { Button } from '#/components/ui/button'

/** When the banner was last closed; it stays away for a week after that. */
const DISMISS_KEY = 'ludo-mela:install-dismissed'
const QUIET_MS = 7 * 24 * 60 * 60 * 1000

type InstallEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> }

// Chrome, Edge and Android fire this once, often before the home screen mounts: keep it for the banner.
let deferred: InstallEvent | null = null
const listeners = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault() // our banner instead of the browser's mini-infobar
    deferred = e as InstallEvent
    listeners.forEach((l) => l())
  })
  window.addEventListener('appinstalled', () => {
    deferred = null
    listeners.forEach((l) => l())
  })
}

const installed = () => matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
/** iPhone and iPad Safari can install, but only by hand from the Share menu. */
const iosSafari = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios|edgios/i.test(navigator.userAgent)
const quiet = () => Date.now() - Number(localStorage.getItem(DISMISS_KEY) ?? 0) < QUIET_MS

/** "Install Ludo Mela" banner on the home screen, until it's installed or the player closes it. */
export function InstallPrompt() {
  const [mode, setMode] = useState<'install' | 'ios' | null>(null)

  useEffect(() => {
    const update = () => setMode(installed() || quiet() ? null : deferred ? 'install' : iosSafari() ? 'ios' : null)
    update()
    listeners.add(update)
    return () => void listeners.delete(update)
  }, [])

  const close = () => {
    localStorage.setItem(DISMISS_KEY, String(Date.now()))
    setMode(null)
  }
  const install = async () => {
    if (!deferred) return
    const e = deferred
    deferred = null // the browser allows one prompt per event
    await e.prompt()
    const { outcome } = await e.userChoice
    if (outcome === 'dismissed') close()
    else setMode(null)
  }

  return (
    <AnimatePresence>
      {mode && (
        <motion.aside
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, height: 0, marginTop: -12 }}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-[#ecdcc0] bg-white py-2 pr-2 pl-2.5 shadow-[0_3px_0_#e0caa5]"
          aria-label="Install the app"
        >
          <img src="/icon-192.png" alt="" className="size-10 shrink-0 rounded-xl" />
          <div className="min-w-0 flex-1 text-left">
            <p className="text-sm leading-tight font-bold">Install Ludo Mela</p>
            <p className="text-xs leading-tight font-semibold text-muted-foreground">
              {mode === 'install' ? (
                'Play from your home screen, even offline'
              ) : (
                <>
                  Tap <HugeiconsIcon icon={Share08Icon} size={13} className="inline align-[-2px]" aria-label="Share" /> then “Add to Home Screen”
                </>
              )}
            </p>
          </div>
          {mode === 'install' && (
            <Button variant="play" className="h-9 shrink-0 px-3 text-sm" onClick={() => void install()}>
              <HugeiconsIcon icon={Download04Icon} /> Install
            </Button>
          )}
          <button type="button" onClick={close} aria-label="Not now" className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground hover:bg-secondary">
            <HugeiconsIcon icon={Cancel01Icon} size={16} />
          </button>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
