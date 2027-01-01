import { useEffect, useState, type ComponentProps } from 'react'
import { api } from '../services/api'

const input = 'rounded-lg border border-gray-300 bg-white p-2'

export default function AdminPromos() {
  const [promos, setPromos] = useState<any[]>([])
  const [restaurants, setRestaurants] = useState<any[]>([])
  const [message, setMessage] = useState('')

  const load = () => api('/admin/promos').then((r) => setPromos(r.data)).catch((e) => setMessage(e.message))

  useEffect(() => {
    load()
    api('/restaurants').then((r) => setRestaurants(r.data ?? [])).catch(() => {})
  }, [])

  const create: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    try {
      await api('/admin/promos', 'POST', {
        code: data.code, ends_on: data.ends_on,
        percent: Number(data.percent), max_discount: Number(data.max_discount),
        min_food: Number(data.min_food), restaurant_id: Number(data.restaurant_id),
      })
      form.reset()
      setMessage('Promo created')
      load()
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  async function toggle(id: number) {
    try {
      await api(`/admin/promos/${id}`, 'PATCH')
      load()
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  return (
    <>
      <form onSubmit={create} className="mb-4 flex flex-wrap items-center gap-3">
        <input name="code" placeholder="Code, e.g. EAT20" aria-label="Code" required minLength={3} maxLength={20} className={input} />
        <input name="percent" type="number" placeholder="Percent off" aria-label="Percent off" required min={1} max={100} className={input} />
        <input name="max_discount" type="number" placeholder="Max discount ৳" aria-label="Maximum discount" required min={1} className={input} />
        <input name="min_food" type="number" placeholder="Min food ৳" aria-label="Minimum food price" min={0} className={input} />
        <select name="restaurant_id" aria-label="Restaurant" className={input}>
          <option value="0">All restaurants</option>
          {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <label>Ends on <input name="ends_on" type="date" required className={input} /></label>
        <button className="rounded-lg bg-orange-600 px-4 py-2 text-white">Create promo</button>
      </form>
      {message && <p className="mb-3">{message}</p>}
      <ul className="divide-y divide-gray-200 rounded-xl bg-white">
        {promos.map((p) => (
          <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
            <span className="mr-auto">
              <strong>{p.code}</strong>: {p.percent}% up to ৳{p.max_discount}, {p.restaurant}, ends {p.ends_on}
              {!p.is_active && ' (off)'}
            </span>
            <button onClick={() => toggle(p.id)} className="text-orange-600">
              {p.is_active ? 'Turn off' : 'Turn on'}
            </button>
          </li>
        ))}
      </ul>
    </>
  )
}