import { BubbleChatIcon, Cancel01Icon, SentIcon } from '@hugeicons/core-free-icons'
import { HugeiconsIcon } from '@hugeicons/react'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState } from 'react'
import { PALETTE } from '#/art/palette'
import { sfx } from '#/art/sounds'
import { Button } from '#/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle, DialogTrigger } from '#/components/ui/dialog'
import type { Player } from '#/game/engine'
import { cn } from '#/lib/utils'
import { CHAT_MAX, type ChatMessage } from '#/online/room'

const PHRASES = ['Good luck!', 'Nice move!', 'So close!', 'Oops!', 'Hurry up!', 'Well played', 'Good game!']
/** A message of only emoji (up to three) shows large, without a bubble. */
const bigEmoji = (t: string) => /^(\p{Extended_Pictographic}\uFE0F?){1,3}$/u.test(t)
const EMOJI = ['😀', '😂', '😮', '😢', '😡', '👍', '👏', '🎉', '🔥', '🎲']

type Props = {
  messages: ChatMessage[]
  /** This player's id: their messages sit on the right. */
  me: string
  players: Player[]
  onSend: (text: string) => void
}

/** Chat for an online game: a header button with an unread count, the chat panel, and a bubble for new messages. */
export function Chat({ messages, me, players, onSend }: Props) {
  const [open, setOpen] = useState(false)
  const [text, setText] = useState('')
  const last = messages.at(-1)
  // Messages already there when the game opened count as read.
  const [seen, setSeen] = useState(last?.at ?? 0)
  const [bubble, setBubble] = useState<ChatMessage | null>(null)
  const list = useRef<HTMLDivElement>(null)

  const unread = open ? 0 : messages.filter((m) => m.at > seen && m.uid !== me).length
  useEffect(() => {
    if (open && last) setSeen(last.at)
  }, [open, last])

  // A new message from someone else: a soft chime, and a bubble over the game while the panel is shut.
  const latest = useRef(last?.id)
  useEffect(() => {
    if (!last || last.id === latest.current) return
    latest.current = last.id
    if (last.uid === me) return
    sfx.chat()
    if (!open) setBubble(last)
  }, [last, me, open])
  useEffect(() => {
    if (!bubble) return
    const t = setTimeout(() => setBubble(null), 4000)
    return () => clearTimeout(t)
  }, [bubble])

  // Keep the newest message in view.
  useEffect(() => {
    if (open) requestAnimationFrame(() => list.current?.scrollTo({ top: list.current.scrollHeight }))
  }, [open, messages.length])

  const who = (uid: string) => players.find((p) => p.uid === uid)
  const send = (t: string) => {
    if (!t.trim()) return
    onSend(t)
    setText('')
  }

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="chunky" size="round" className="relative" aria-label={unread ? `Chat, ${unread} new` : 'Chat'}>
            <HugeiconsIcon icon={BubbleChatIcon} />
            {unread > 0 && (
              <span className="absolute -top-1 -right-1 grid h-5 min-w-5 place-items-center rounded-full border-2 border-white bg-[#d93f4c] px-1 text-[11px] leading-none font-extrabold text-white">
                {unread > 9 ? '9+' : unread}
              </span>
            )}
          </Button>
        </DialogTrigger>
        <DialogContent
          showCloseButton={false}
          className="game-panel flex h-[min(34rem,86dvh)] max-w-[calc(100%-1.5rem)] flex-col gap-0 overflow-visible rounded-[1.75rem] border-[3px] border-[#f0e3cc] p-0 pt-8 sm:max-w-sm"
        >
          <DialogTitle className="ribbon absolute -top-5 left-1/2 -translate-x-1/2 text-xl">Chat</DialogTitle>
          <DialogDescription className="sr-only">Messages to everyone in this game</DialogDescription>
          <DialogClose asChild>
            <Button variant="chunky" size="round" className="absolute -top-4 -right-2 size-10" aria-label="Close">
              <HugeiconsIcon icon={Cancel01Icon} />
            </Button>
          </DialogClose>

          <div ref={list} className="flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto px-4 py-2" role="log" aria-live="polite">
            {messages.length === 0 && (
              <p className="m-auto max-w-[16rem] text-center text-sm font-semibold text-muted-foreground">Say hi! Tap a quick message below or type your own.</p>
            )}
            {messages.map((m, i) => {
              const p = who(m.uid)
              const mine = m.uid === me
              const color = p ? PALETTE[p.color] : null
              const first = messages[i - 1]?.uid !== m.uid // name only on the first of a run
              return (
                <div key={m.id} className={cn('flex max-w-[85%] flex-col', mine ? 'items-end self-end' : 'items-start self-start')}>
                  {first && !mine && (
                    <span className="mb-0.5 px-1 text-xs font-extrabold" style={{ color: color?.dark }}>
                      {p?.name ?? 'Player'}
                    </span>
                  )}
                  {bigEmoji(m.text) ? (
                    <span className="text-4xl leading-tight">{m.text}</span>
                  ) : (
                    <span
                      className={cn('rounded-2xl px-3 py-1.5 text-sm font-semibold break-words', mine ? 'rounded-br-md' : 'rounded-bl-md')}
                      style={mine ? { background: color?.base ?? '#2e1f16', color: color?.ink ?? '#fff' } : { background: color?.light ?? '#f1e5d0', color: '#2e1f16' }}
                    >
                      {m.text}
                    </span>
                  )}
                </div>
              )
            })}
          </div>

          <div className="grid gap-2 border-t-2 border-[#f0e3cc] px-3 pt-3 pb-4">
            <div className="-mx-3 flex gap-1.5 overflow-x-auto px-3 pb-0.5 [scrollbar-width:none]">
              {PHRASES.map((t) => (
                <button key={t} type="button" onClick={() => send(t)} className="shrink-0 rounded-full border-2 border-[#ecdcc0] bg-white px-3 py-1 text-xs font-bold whitespace-nowrap hover:bg-[#fffaf1]">
                  {t}
                </button>
              ))}
            </div>
            <div className="flex justify-between">
              {EMOJI.map((e) => (
                <button key={e} type="button" onClick={() => send(e)} className="grid size-8 place-items-center rounded-full text-xl hover:bg-secondary" aria-label={`Send ${e}`}>
                  {e}
                </button>
              ))}
            </div>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault()
                send(text)
              }}
            >
              <input
                value={text}
                onChange={(e) => setText(e.target.value)}
                maxLength={CHAT_MAX}
                placeholder="Type a message"
                aria-label="Message"
                enterKeyHint="send"
                className="h-11 min-w-0 flex-1 rounded-full border-2 border-[#ecdcc0] bg-white px-4 text-sm font-semibold outline-none focus-visible:border-foreground"
              />
              <Button type="submit" variant="play" size="round" className="size-11 shrink-0" disabled={!text.trim()} aria-label="Send">
                <HugeiconsIcon icon={SentIcon} />
              </Button>
            </form>
          </div>
        </DialogContent>
      </Dialog>

      <AnimatePresence>
        {bubble && (
          <motion.button
            key={bubble.id}
            type="button"
            onClick={() => {
              setBubble(null)
              setOpen(true)
            }}
            initial={{ opacity: 0, y: -12, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8 }}
            className="fixed top-16 left-1/2 z-50 flex max-w-[min(22rem,calc(100%-2rem))] -translate-x-1/2 items-center gap-2 rounded-2xl border-2 border-white bg-white px-3 py-2 text-left shadow-[0_10px_28px_-10px_rgba(46,31,22,0.45)]"
            aria-label="Open chat"
          >
            <span className="size-3 shrink-0 rounded-full" style={{ background: PALETTE[who(bubble.uid)?.color ?? 'red'].base }} />
            <span className="min-w-0 text-sm">
              <span className="font-extrabold" style={{ color: PALETTE[who(bubble.uid)?.color ?? 'red'].dark }}>
                {who(bubble.uid)?.name ?? 'Player'}:
              </span>{' '}
              <span className="font-semibold break-words">{bubble.text}</span>
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </>
  )
}
