import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { api, getToken } from '../services/api'

export default function RiderPage() {
  const [orders, setOrders] = useState<any[]>([])
  const [message, setMessage] = useState('')
    const [history, setHistory] = useState<any[]>([])

   const load = () => {
    api('/rider/orders').then((r) => setOrders(r.data)).catch((e) => setMessage(e.message))
    api('/rider/history').then((r) => setHistory(r.data)).catch(() => {})
  }

  useEffect(() => {
    if (!getToken()) return
    load()
    const timer = setInterval(load, 10000)
    return () => clearInterval(timer)
  }, [])

  if (!getToken()) return <Navigate to="/login" replace />

  async function act(url: string, body?: object) {
    try {
      const result = await api(url, 'POST', body)
      setMessage(result.message)
    } catch (e) {
      setMessage((e as Error).message)
    }
    load()
  }

  function deliver(id: number) {
    const code = prompt('Enter the customer’s 4-digit code')?.trim()
    if (code) act(`/rider/orders/${id}/deliver`, { code })
  }

  const button = 'w-full rounded-lg bg-orange-600 p-3 font-semibold text-white'
  return (
    <main className="mx-auto max-w-md px-4 py-8">
      <h1 className="mb-4 text-3xl font-bold">My deliveries</h1>
      {message && <p className="mb-3">{message}</p>}
      {orders.length === 0 && <p>No deliveries assigned.</p>}
      {orders.map((o) => (
        <div key={o.id} className="mb-4 space-y-2 rounded-xl bg-white p-5">
          <h2 className="font-bold">#{o.id} from {o.restaurant}</h2>
          <p>{o.customer}: <a href={`tel:${o.phone}`} className="text-orange-600">{o.phone}</a></p>
          <p>{o.address}</p>
          <p className="font-bold">
            {o.payment_method === 'cod' ? `Collect ৳${o.total}` : 'Already paid'}
          </p>
          {o.status === 'preparing' ? (
            <button onClick={() => act(`/rider/orders/${o.id}/pickup`)} className={button}>Picked up</button>
          ) : (
            <button onClick={() => deliver(o.id)} className={button}>Mark delivered</button>
          )}
        </div>
      ))}
            <h2 className="mb-3 mt-8 text-2xl font-bold">History</h2>
      {history.length === 0 && <p>No finished deliveries yet.</p>}
      {history.map((o) => (
        <div key={o.id} className="mb-3 rounded-xl bg-white p-4">
          <p className="font-bold">#{o.id} from {o.restaurant}</p>
          <p className="capitalize">{o.status}, ৳{o.total}{o.payment_method === 'cod' && ' (cash)'}</p>
          <p className="text-sm text-gray-500">{new Date(o.finished_at).toLocaleString()}</p>
        </div>
      ))}
    </main>
  )
}