import { useEffect, useState, type ComponentProps } from 'react'
import { api } from '../services/api'
import { Messages, type Message } from './SupportChat'

export default function AdminSupport() {
  const [waiting, setWaiting] = useState<{ id: number; username: string }[]>([])
  const [selected, setSelected] = useState<{ id: number; username: string } | null>(null)
  const [list, setList] = useState<Message[]>([])
  const [error, setError] = useState('')

  const load = async () => {
    try {
      setWaiting((await api('/admin/support')).data)
      if (selected) setList((await api(`/admin/support/${selected.id}`)).data)
    } catch (e) {
      setError((e as Error).message)
    }
  }

  useEffect(() => {
    load()
    const timer = setInterval(load, 5000)
    return () => clearInterval(timer)
  }, [selected])

  const reply: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    try {
      setError('')
      await api(`/admin/support/${selected!.id}`, 'POST', { body: new FormData(form).get('body') })
      form.reset()
      await load()
    } catch (err) {
      setError((err as Error).message)
    }
  }

  return (
    <>
      {error && <p className="mb-3 text-red-600">{error}</p>}
      <div className="mb-4 flex flex-wrap gap-2">
        {waiting.length === 0 && <p>No customers are waiting.</p>}
        {waiting.map((w) => (
          <button key={w.id} onClick={() => { setList([]); setSelected(w) }}
            className="rounded-full bg-white px-4 py-2">{w.username}</button>
        ))}
      </div>
      {selected && (
        <div className="flex h-[28rem] flex-col rounded-xl bg-white">
          <p className="border-b border-gray-200 p-4 font-bold">{selected.username}</p>
          <Messages list={list} me="admin" />
          <form key={selected.id} onSubmit={reply} className="flex gap-2 border-t border-gray-200 p-3">
            <input name="body" required maxLength={1000} placeholder="Write a reply" aria-label="Reply"
              className="min-w-0 flex-1 rounded-lg border border-gray-300 p-2" />
            <button className="rounded-lg bg-orange-600 px-4 text-white">Reply</button>
          </form>
        </div>
      )}
    </>
  )
}