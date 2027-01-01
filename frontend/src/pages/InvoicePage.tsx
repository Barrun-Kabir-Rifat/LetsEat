import { useEffect, useState } from 'react'
import { useParams } from 'react-router'
import { api } from '../services/api'

export default function InvoicePage() {
  const { id } = useParams()
  const [order, setOrder] = useState<any>(null)
  const [message, setMessage] = useState('Loading…')

  useEffect(() => {
    async function find() {
      // own orders, then owner's restaurants, then everything (admin)
      for (const path of ['/orders/mine', '/my/orders', '/orders']) {
        try {
          const r = await api(path)
          const found = r.data?.find((o: any) => String(o.id) === id)
          if (found) {
            setOrder(found)
            return
          }
        } catch {
          // this account isn't allowed to use that list
        }
      }
      setMessage('Invoice not found')
    }
    find()
  }, [id])

  if (!order) return <p className="p-8">{message}</p>

  return (
    <div className="mx-auto my-10 max-w-md space-y-3 rounded-2xl bg-white p-8">
      <h1 className="text-2xl font-bold">LetsEat invoice #{order.id}</h1>
      <p className="text-sm text-gray-500">Demo, not a real transaction</p>
      <p>{order.restaurant_name}<br />{new Date(order.created_at).toLocaleString()}</p>
      <p>{order.address}, {order.phone}</p>

      <ul className="divide-y divide-gray-200">
        {order.items?.map((i: any, index: number) => (
          <li key={index} className="flex justify-between py-2">
            <span>{i.quantity} × {i.name}</span>
            <span>৳{(i.quantity * Number(i.price)).toFixed(2)}</span>
          </li>
        ))}
      </ul>

      <div className="border-t border-gray-200 pt-2">
        <p className="flex justify-between"><span>Delivery charge</span><span>৳{order.delivery_charge}</span></p>
        <p className="flex justify-between"><span>Service charge</span><span>৳{order.service_charge}</span></p>
        <p className="flex justify-between"><span>Platform fee</span><span>৳{order.platform_fee}</span></p>
        {Number(order.discount) > 0 && (
          <p className="flex justify-between text-green-700">
            <span>Promo {order.promo_code}</span><span>−৳{order.discount}</span>
          </p>
        )}
        <p className="mt-2 flex justify-between text-xl font-bold">
          <span>Total</span><span>৳{order.total}</span>
        </p>
      </div>

      <p className="capitalize">Order status: {order.status}</p>
      <p className="capitalize">Payment: {order.payment_status}</p>
      {order.transaction_id && <p className="break-all">Transaction: {order.transaction_id}</p>}
      <button onClick={() => window.print()}
        className="w-full rounded-lg bg-orange-600 p-3 text-white print:hidden">Print or save as PDF</button>
    </div>
  )
}