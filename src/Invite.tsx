import { useState } from 'react'
import { copy } from './copy'
import { track } from './lib/analytics'
import { inviteText } from './lib/challenge'

/** Home screen invitation: the phone's share sheet where there is one, otherwise the clipboard. */
export default function Invite({ dayNo, myTotal }: { dayNo: number; myTotal: number | null }) {
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle')

  const invite = async () => {
    track('invite-clicked')
    const text = inviteText(window.location.origin + window.location.pathname, dayNo, myTotal)
    if (navigator.share) {
      try {
        await navigator.share({ text })
        return
      } catch (e) {
        // The player closed the share sheet: nothing to do. Any other failure falls back to copying.
        if (e instanceof Error && e.name === 'AbortError') return
      }
    }
    setState((await copy(text)) ? 'copied' : 'failed')
  }

  return (
    <button
      onClick={invite}
      className="flex w-full animate-rise items-center gap-3 rounded-3xl bg-coral px-4 py-3 text-left shadow-lg shadow-coral/30 transition active:scale-[0.98]"
    >
      <span className="text-3xl" aria-hidden="true">
        👥
      </span>
      <span aria-live="polite">
        <span className="block text-lg font-bold leading-tight">
          {state === 'copied' ? '✓ Invite copied!' : state === 'failed' ? 'Could not copy' : 'Invite friends to play'}
        </span>
        <span className="block text-sm text-white/85">
          {state === 'copied'
            ? 'Paste it in WhatsApp or any chat'
            : state === 'failed'
              ? 'Share the address of this page instead'
              : myTotal === null
                ? 'Same 5 questions today. Who scores higher?'
                : `Challenge them to beat your ${myTotal.toLocaleString('en-US')}`}
        </span>
      </span>
    </button>
  )
}
