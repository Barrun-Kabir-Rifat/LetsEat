import { useEffect, useRef, useState, type ComponentProps } from 'react'
import { api } from '../services/api'

export type Message = { id: number; sender: 'user' | 'ai' | 'admin'; body: string; seen: boolean }
const names = { user: 'Customer', ai: 'AI assistant', admin: 'Support team' }

export function Messages({ list, me }: { list: Message[]; me: 'user' | 'admin' }) {
  const end = useRef<HTMLDivElement>(null)
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }) }, [list.length])
  const lastMine = list.filter((m) => m.sender === me).at(-1)?.id
  return (
    <div className="flex-1 space-y-3 overflow-y-auto p-4">
      {list.map((m) => (
        <div key={m.id} className={m.sender === me ? 'text-right' : ''}>
          {m.sender !== me && <p className="text-xs text-gray-500">{names[m.sender]}</p>}
          <p className={`inline-block max-w-[85%] whitespace-pre-wrap break-words rounded-xl px-3 py-2 text-left ${
            m.sender === me ? 'bg-orange-600 text-white' : 'bg-gray-100'}`}>{m.body}</p>
            {m.id === lastMine && <p className="text-xs text-gray-500">{m.seen ? 'Seen' : 'Delivered'}</p>}
        </div>
      ))}
      <div ref={end} />
    </div>
  )
}

export default function SupportChat() {
  const [open, setOpen] = useState(false)
  const [list, setList] = useState<Message[]>([])
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  const load = () => api('/support').then((r) => setList(r.data)).catch((e) => setError(e.message))

  useEffect(() => {
    if (!open) return
    load()
    const timer = setInterval(load, 2000) // picks up replies from the support team
    return () => clearInterval(timer)
  }, [open])

  async function send(human: boolean) {
    const body = text.trim() || (human ? 'I want to talk to a person.' : '')
    if (!body || sending) return
    setSending(true)
    setError('')
    try {
      await api('/support', 'POST', { body, human })
      setText('')
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
    setSending(false)
  }
 async function resume() {
  try {
    setError('')
    await api('/support/resume', 'POST')
    setNotice('AI is back on this chat.')
  } catch (e) {
    setError((e as Error).message)
  }
}

async function clearChat() {
  if (!confirm('Delete your whole chat history?')) return
  try {
    setError('')
    await api('/support', 'DELETE')
    setList([])
    setNotice('Chat deleted.')
  } catch (e) {
    setError((e as Error).message)
  }
}

  const submit: NonNullable<ComponentProps<'form'>['onSubmit']> = (e) => {
    e.preventDefault()
    send(false)
  }

  if (!open) return (
    <button onClick={() => setOpen(true)}
      className="fixed bottom-5 right-5 rounded-full bg-orange-600 px-5 py-3 text-white shadow-lg">Help</button>
  )

  return (
    <section aria-label="Customer support"
      className="fixed bottom-5 right-5 z-20 flex h-[28rem] max-h-[80vh] w-[22rem] max-w-[calc(100vw-2.5rem)] flex-col rounded-xl bg-white shadow-xl">
      <header className="flex justify-between border-b border-gray-200 p-4">
        <strong>LetsEat support</strong>
        <button onClick={() => setOpen(false)}>Close</button>
      </header>
      <Messages list={list} me="user" />
      {sending && <p className="px-4 text-sm text-gray-500">Sending…</p>}
      {error && <p className="px-4 text-sm text-red-600">{error}</p>}
      <form onSubmit={submit} className="space-y-2 border-t border-gray-200 p-3">
        <div className="flex gap-2">
          <input value={text} onChange={(e) => setText(e.target.value)} maxLength={1000}
            placeholder="Ask about your order" aria-label="Message"
            className="min-w-0 flex-1 rounded-lg border border-gray-300 p-2" />
          <button disabled={sending} className="rounded-lg bg-orange-600 px-4 text-white disabled:opacity-50">Send</button>
        </div>
        <button type="button" disabled={sending} onClick={() => send(true)} className="text-sm text-orange-600">
          Talk to a person
        </button>
        <button type="button" onClick={resume} className="ml-4 text-sm text-gray-600">
  Back to AI
</button>
<button type="button" onClick={clearChat} className="ml-4 text-sm text-red-600">
  Clear chat
</button>
{notice && <p className="text-sm text-gray-500">{notice}</p>}
      </form>
    </section>
  )
}