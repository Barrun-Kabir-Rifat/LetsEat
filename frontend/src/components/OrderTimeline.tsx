import { useEffect, useState } from 'react'
import { api } from '../services/api'

const time = (value: string) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export default function OrderTimeline({ order, customer }: { order: any; customer?: boolean }) {
  const [now, setNow] = useState(Date.now)
  const [message, setMessage] = useState('')
  const finished = order.status === 'delivered' || order.status === 'cancelled'

  useEffect(() => {
    if (finished) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [finished])

  const deadline = order.status === 'pending' ? order.expires_at : order.due_at
  const left = !finished && deadline
    ? Math.floor((Date.parse(deadline) - now) / 1000)
    : null
  const late = left !== null && left < 0

  async function cancel() {
    if (!confirm('Cancel this late order?')) return
    try {
      await api(`/orders/${order.id}/cancel`, 'POST')
      setMessage('Order cancelled')
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  const money: Record<string, string> = {
    paid: order.status === 'delivered' ? 'Payment released to restaurant' : 'Payment held',
    refunded: 'Payment refunded',
  }

  return (
    <div className="my-3">
      <ol className="border-l-2 border-orange-300 pl-4">
        {order.events?.map((e: any, index: number) => (
          <li key={index} className="mb-2">
            <span className="font-semibold capitalize">{e.status}</span>
            <span className="ml-2 text-sm text-gray-500">{time(e.created_at)}</span>
            {e.note && <p className="text-sm text-red-600">{e.note}</p>}
          </li>
        ))}
      </ol>
      {left !== null && (
        <p className={late ? 'text-red-600' : 'text-orange-600'}>
          {late
            ? 'This step is late'
            : `Time left: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
        </p>
      )}
      {order.payment_method === 'online' && money[order.payment_status] && (
        <p>{money[order.payment_status]} (demo)</p>
      )}
      {customer && !finished && (
        <p className="my-2">
          Delivery code: <strong>{order.delivery_code}</strong>. Share it only after you get your food.
        </p>
      )}
      {customer && late && order.status !== 'pending' && (
        <button onClick={cancel} className="rounded-lg border border-red-600 px-4 py-2 text-red-600">
          Cancel order{order.payment_status === 'paid' && ' and refund'}
        </button>
      )}
      {message && <p>{message}</p>}
    </div>
  )
}