import { useCallback, useEffect, useState } from 'react'
import { api } from '../services/api'

const statuses = ['pending', 'preparing', 'delivering', 'delivered', 'cancelled']

export default function AdminOrders({ path = '/orders' }: { path?: string }) {
  const [orders, setOrders] = useState<any[] | null>(null)
  const [error, setError] = useState('')

  const load = useCallback(
   () => api(path)
      .then((r) => { setOrders(r.data ?? []); setError('') })
      .catch((e) => setError(e.message)),
    [path],
  )

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000) // picks up new orders
    return () => clearInterval(timer)
  }, [load])

  async function changeStatus(id: number, status: string) {
    try {
      await api(`/orders/${id}/status`, 'PATCH', { status })
      await load()
    } catch (e) {
      setError((e as Error).message)
    }
  }

  return (
    <>
      {error && <p className="mb-3 text-red-600">{error}</p>}
      {orders?.length === 0 && <p>No orders yet.</p>}
      {orders?.map((o) => (
        <div key={o.id} className="mb-4 rounded-xl bg-white p-5">
          <div className="flex flex-wrap justify-between gap-3">
            <h2 className="font-bold">#{o.id}, {o.restaurant_name}</h2>
            <select value={o.status} onChange={(e) => changeStatus(o.id, e.target.value)}
              aria-label={`Status of order ${o.id}`} className="rounded-lg border p-2 capitalize">
              {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
            </select>
          </div>
          <p>{o.username}, {o.phone}</p>
          <p className="text-gray-500">{o.address}</p>
          <ul className="my-2">
            {o.items?.map((i: any, index: number) => <li key={index}>{i.quantity} × {i.name}</li>)}
          </ul>
          <p className="font-bold">Total: ৳{o.total}</p>
        </div>
      ))}
    </>
  )
}