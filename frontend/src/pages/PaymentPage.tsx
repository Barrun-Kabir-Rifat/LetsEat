import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router'
import { api } from '../services/api'

const providers = [
  ['bkash', 'bKash'], ['nagad', 'Nagad'], ['rocket', 'Rocket'], ['bank', 'Bank transfer'],
]

export default function PaymentPage() {
  const { id } = useParams()
  const [order, setOrder] = useState<any>(null)
  const [message, setMessage] = useState('Loading…')
  const [busy, setBusy] = useState(false)
  
     const [provider, setProvider] = useState('')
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
        const result = await api(`/orders/${id}/pay`, 'POST', { provider })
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
              <div className="grid grid-cols-2 gap-3">
                {providers.map(([key, label]) => (
                  <button key={key} onClick={() => setProvider(key)} aria-pressed={provider === key}
                    className={`rounded-lg border-2 p-3 ${provider === key ? 'border-orange-600 bg-orange-50' : 'border-gray-200'}`}>
                    <img src={`/payment/${key}.png`} alt="" className="mx-auto mb-1 h-8"
                      onError={(e) => { e.currentTarget.style.display = 'none' }} />
                    {label}
                  </button>
                ))}
              </div>
              <button onClick={pay} disabled={busy || !provider}
                className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white disabled:opacity-50">
                Pay now (demo)
              </button>
            </>
      )}
      {message && <p className="break-all">{message}</p>}
      <Link to="/orders" className="block text-orange-600">Go to My orders</Link>
    </div>
  )
}