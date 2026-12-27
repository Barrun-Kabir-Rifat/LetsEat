import { useEffect, useState } from 'react'

const time = (value: string) =>
  new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })

export default function OrderTimeline({ order }: { order: any }) {
  const [now, setNow] = useState(Date.now)
  const waiting = order.status === 'pending' && Boolean(order.expires_at)

  useEffect(() => {
    if (!waiting) return
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [waiting])

  const left = waiting
    ? Math.max(0, Math.floor((Date.parse(order.expires_at) - now) / 1000))
    : 0
  const unpaid = order.payment_method === 'online' && order.payment_status === 'unpaid'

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
      {waiting && (
        <p className="text-orange-600">
          {left === 0
            ? 'Time is up. Cancelling…'
            : `${unpaid ? 'Waiting for payment' : 'Waiting for the restaurant to accept'}: ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`}
        </p>
      )}
      {order.payment_status === 'refunded' && <p>Payment refunded (demo)</p>}
    </div>
  )
}