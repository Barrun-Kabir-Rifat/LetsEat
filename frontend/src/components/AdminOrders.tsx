import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../services/api'
import OrderTimeline from './OrderTimeline'

export default function AdminOrders({ path = '/orders' }: { path?: string }) {
  const owner = path === '/my/orders'
  const [orders, setOrders] = useState<any[] | null>(null)
  const [riders, setRiders] = useState<any[]>([])
  const [assigned, setAssigned] = useState<any[]>([])
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    try {
      const result = await api(path)
      setOrders(result.data ?? [])
      if (owner) {
        setRiders((await api('/my/riders')).data)
        setAssigned((await api('/my/assignments')).data)
      }
    } catch (e) {
      setError((e as Error).message)
    }
  }, [path, owner])

  useEffect(() => {
    load()
    const timer = setInterval(load, 15000)
    return () => clearInterval(timer)
  }, [load])

  async function send(url: string, body: object) {
    setError('')
    try {
      await api(url, 'PATCH', body)
    } catch (e) {
      setError((e as Error).message)
    }
    await load()
  }

  function changeStatus(id: number, status: string) {
    let reason = ''
    if (status === 'cancelled') {
      reason = prompt('Why are you cancelling this order?')?.trim() ?? ''
      if (!reason) return
    }
        let code = ''
    if (status === 'delivered' && owner) {
      code = prompt('Enter the customer’s 4-digit delivery code')?.trim() ?? ''
      if (!code) return
    }
    send(`/orders/${id}/status`, { status, reason, code })
  }

    const statuses = ['preparing', 'delivering', 'delivered', 'cancelled']

  return (
    <>
      {error && <p className="mb-3 text-red-600">{error}</p>}
      {orders?.length === 0 && <p>No orders yet.</p>}
      {orders?.map((o) => {
        const finished = o.status === 'delivered' || o.status === 'cancelled'
        const riderId = assigned.find((a) => a.order_id === o.id)?.rider_id ?? ''
        return (
          <div key={o.id} className="mb-4 rounded-xl bg-white p-5">
            <div className="flex flex-wrap justify-between gap-3">
              <h2 className="font-bold">#{o.id}, {o.restaurant_name}</h2>
              <select value={o.status} disabled={finished} aria-label={`Status of order ${o.id}`}
                onChange={(e) => changeStatus(o.id, e.target.value)} className="rounded-lg border p-2 capitalize">
                {!statuses.includes(o.status) && <option value={o.status}>{o.status}</option>}
                {statuses.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </div>
            <p>{o.username}, {o.phone}</p>
            <p className="text-gray-500">{o.address}</p>
            <ul className="my-2">
              {o.items?.map((i: any, index: number) => <li key={index}>{i.quantity} × {i.name}</li>)}
            </ul>
            {owner && (o.status === 'preparing' || o.status === 'delivering') && (
              <select value={riderId} aria-label={`Rider for order ${o.id}`} className="rounded-lg border p-2"
                onChange={(e) => send(`/orders/${o.id}/rider`, { rider_id: Number(e.target.value) })}>
                <option value="" disabled>Assign rider</option>
                {riders.filter((r) => r.rider_of === o.restaurant_id)
                  .map((r) => <option key={r.id} value={r.id}>{r.username}</option>)}
              </select>
            )}
            <OrderTimeline order={o} />
            <p className="font-bold">Total: ৳{o.total}</p>
            {o.payment_status !== 'unpaid' && (
              <Link to={`/invoice/${o.id}`} className="text-orange-600">View invoice</Link>
            )}
          </div>
        )
      })}
    </>
  )
}