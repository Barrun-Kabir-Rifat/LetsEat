import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import { api, getToken } from '../services/api'
import OrderTimeline from '../components/OrderTimeline'


export default function MyOrdersPage() {
  const [orders, setOrders] = useState<any[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!getToken()) return
    const load = () => api('/orders/mine')
      .then((r) => { setOrders(r.data ?? []); setError('') })
      .catch((e) => setError(e.message))
    load()
    const timer = setInterval(load, 15000) // shows status changes
    return () => clearInterval(timer)
  }, [])

  if (!getToken()) return <Navigate to="/login" replace />

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="mb-5 text-3xl font-bold">My orders</h1>
      {error && <p className="text-red-600">{error}</p>}
      {orders?.length === 0 && <p>You have no orders yet.</p>}
      {orders?.map((o) => (
        <div key={o.id} className="mb-4 rounded-xl bg-white p-6">
          <div className="flex flex-wrap justify-between gap-2">
            <h2 className="text-xl font-bold">{o.restaurant_name}</h2>
            <span className="rounded-full bg-orange-100 px-3 py-1 capitalize">{o.status}</span>
          </div>
          <p className="text-sm text-gray-500">
            Order #{o.id}, {new Date(o.created_at).toLocaleString()}
          </p>
          <ul className="my-3">
            {o.items?.map((i: any, index: number) => (
              <li key={index}>{i.quantity} × {i.name} (৳{i.price})</li>
            ))}
          </ul>
                             <OrderTimeline order={o} customer />
                              {o.payment_method === 'online' && o.payment_status === 'unpaid' && o.status === 'pending' && (
            <Link to={`/pay/${o.id}`} className="text-orange-600">Pay now</Link>
          )}
                    {o.payment_status !== 'unpaid' && (
            <Link to={`/invoice/${o.id}`} className="block text-orange-600">View invoice</Link>
          )}
          <p className="font-bold">Total: ৳{o.total}</p>
          <p className="text-gray-500">{o.address}, {o.phone}</p>
        </div>
      ))}
    </main>
  )
}