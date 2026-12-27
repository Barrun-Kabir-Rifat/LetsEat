import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../services/api'

export default function PaymentPage() {
  const { id } = useParams()
  const [order, setOrder] = useState<any>(null)
  const [message, setMessage] = useState('Loading…')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    api('/orders/mine')
      .then((r) => {
        const found = r.data?.find((o: any) => String(o.id) === id)
        setOrder(found)
        setMessage(found ? '' : 'Order not found')
      })
      .catch((e) => setMessage(e.message))
  }, [id])

  async function pay() {
    setBusy(true)
    try {
      const result = await api(`/orders/${id}/pay`, 'POST')
      setOrder({ ...order, payment_status: 'paid' })
      setMessage(`Payment successful. Transaction ${result.transaction_id}`)
    } catch (e) {
      setMessage((e as Error).message)
    }
    setBusy(false)
  }

  return (
    <div className="mx-auto mt-12 max-w-sm space-y-4 rounded-2xl bg-white p-8 text-center">
      <h1 className="text-2xl font-bold">Demo payment</h1>
      <p className="text-sm text-gray-500">No real money is charged.</p>
      {order && (
        <>
          <p>Order #{order.id}, {order.restaurant_name}</p>
          <p className="text-3xl font-bold">৳{order.total}</p>
          {order.payment_status === 'unpaid' && order.status === 'pending' && (
            <button onClick={pay} disabled={busy}
              className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white disabled:opacity-50">
              Pay now (demo)
            </button>
          )}
        </>
      )}
      {message && <p className="break-all">{message}</p>}
      <Link to="/orders" className="block text-orange-600">Go to My orders</Link>
    </div>
  )
}