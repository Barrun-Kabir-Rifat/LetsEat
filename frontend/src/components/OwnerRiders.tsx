import { useEffect, useState, type ComponentProps } from 'react'
import { api } from '../services/api'

const input = 'rounded-lg border border-gray-300 bg-white p-2'

export default function OwnerRiders({ restaurants }: { restaurants: any[] }) {
  const [riders, setRiders] = useState<any[]>([])
  const [message, setMessage] = useState('')

  const load = () => api('/my/riders').then((r) => setRiders(r.data)).catch((e) => setMessage(e.message))
  useEffect(() => { load() }, [])

  const add: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    try {
      await api('/my/riders', 'POST', { ...data, restaurant_id: Number(data.restaurant_id) })
      form.reset()
      setMessage('Rider added')
      load()
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  async function remove(id: number) {
    if (!confirm('Remove this rider?')) return
    await api(`/my/riders/${id}`, 'DELETE').catch((e) => setMessage(e.message))
    load()
  }

  return (
    <>
      <form onSubmit={add} className="mb-4 flex flex-wrap gap-3">
        <input name="username" placeholder="Rider username" aria-label="Rider username" required autoComplete="off" className={input} />
        <input name="password" type="password" placeholder="Password" aria-label="Password" required minLength={8} autoComplete="new-password" className={input} />
        <input name="phone" type="tel" placeholder="Phone" aria-label="Phone" maxLength={20} className={input} />
        <select name="restaurant_id" required aria-label="Restaurant" className={input}>
          <option value="">Choose restaurant</option>
          {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <button className="rounded-lg bg-orange-600 px-4 py-2 text-white">Add rider</button>
      </form>
      {message && <p className="mb-3">{message}</p>}
      <ul className="divide-y divide-gray-200 rounded-xl bg-white">
        {riders.map((r) => (
          <li key={r.id} className="flex flex-wrap gap-3 p-4">
            <span className="mr-auto">{r.username}, {r.phone}, {r.restaurant}</span>
            <button onClick={() => remove(r.id)} className="text-red-600">Remove</button>
          </li>
        ))}
      </ul>
    </>
  )
}