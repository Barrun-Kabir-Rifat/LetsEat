import { useEffect, useState, type ComponentProps } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, getToken } from '../services/api'
import { getCart, saveCart } from '../services/cart'

const steps = ['Cart', 'Delivery', 'Payment']
const button = 'w-full rounded-lg bg-orange-600 p-3 font-semibold text-white disabled:opacity-50'
const input = 'w-full rounded-lg border border-gray-300 bg-white p-3'

export default function CartPage() {
  const navigate = useNavigate()
  const [cart, setCart] = useState(getCart)
  const [step, setStep] = useState(0)
  const [details, setDetails] = useState({ phone: '', address: '' })
  const [method, setMethod] = useState('cod')
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  // fill in saved details from the profile
  useEffect(() => {
    if (getToken()) {
      api('/me').then((p) => setDetails({ phone: p.phone, address: p.address })).catch(() => {})
    }
  }, [])

  function change(id: number, by: number) {
    const items = cart.items
      .map((i) => i.menu_item_id === id ? { ...i, quantity: Math.min(i.quantity + by, 50) } : i)
      .filter((i) => i.quantity > 0)
    saveCart({ ...cart, items })
    setCart({ ...cart, items })
  }

  const saveDetails: NonNullable<ComponentProps<'form'>['onSubmit']> = (e) => {
    e.preventDefault()
    setStep(2)
  }

  async function placeOrder() {
    setSending(true)
    setMessage('')
    try {
      const result = await api('/orders', 'POST', {
        ...details, payment_method: method,
        restaurant_id: cart.restaurantId, items: cart.items,
      })
      saveCart({ restaurantId: 0, items: [] })
      navigate(method === 'online' ? `/pay/${result.id}` : '/orders')
    } catch (e) {
      setMessage((e as Error).message)
      setSending(false)
    }
  }

  const total = cart.items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0).toFixed(2)

  if (cart.items.length === 0) {
    return <p className="p-8">Your cart is empty. <Link to="/" className="text-orange-600">Browse restaurants</Link></p>
  }

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <ol className="mb-8 flex justify-between">
        {steps.map((name, index) => (
          <li key={name} className={index <= step ? 'font-bold text-orange-600' : 'text-gray-400'}>
            {index + 1}. {name}
          </li>
        ))}
      </ol>

      {step === 0 && (
        <>
          <ul className="mb-4 divide-y divide-gray-200 rounded-xl bg-white">
            {cart.items.map((i) => (
              <li key={i.menu_item_id} className="flex items-center gap-4 p-4">
                <span className="mr-auto">{i.name} (৳{i.price})</span>
                <button onClick={() => change(i.menu_item_id, -1)} aria-label={`One less ${i.name}`}
                  className="h-8 w-8 rounded-full border">−</button>
                <span>{i.quantity}</span>
                <button onClick={() => change(i.menu_item_id, 1)} aria-label={`One more ${i.name}`}
                  className="h-8 w-8 rounded-full border">+</button>
              </li>
            ))}
          </ul>
          <p className="mb-4 text-right text-xl font-bold">Total: ৳{total}</p>
          {getToken()
            ? <button onClick={() => setStep(1)} className={button}>Continue to delivery</button>
            : <Link to="/login" className="text-orange-600">Log in to continue</Link>}
        </>
      )}

      {step === 1 && (
        <form onSubmit={saveDetails} className="space-y-3">
          <input type="tel" value={details.phone} placeholder="Phone number" aria-label="Phone number"
            onChange={(e) => setDetails({ ...details, phone: e.target.value })}
            required minLength={6} maxLength={20} className={input} />
          <textarea value={details.address} placeholder="Delivery address" aria-label="Delivery address"
            onChange={(e) => setDetails({ ...details, address: e.target.value })}
            required maxLength={500} className={input} />
          <button className={button}>Continue to payment</button>
          <button type="button" onClick={() => setStep(0)} className="w-full">Back</button>
        </form>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p>Deliver to: {details.address}, {details.phone}</p>
          {[['cod', 'Cash on delivery'], ['online', 'Pay online (demo)']].map(([value, label]) => (
            <label key={value} className="block rounded-lg border border-gray-300 bg-white p-4">
              <input type="radio" checked={method === value} onChange={() => setMethod(value)} /> {label}
            </label>
          ))}
          {message && <p className="text-red-600">{message}</p>}
          <button onClick={placeOrder} disabled={sending} className={button}>
            {method === 'online' ? 'Continue to pay' : 'Place order'} ৳{total}
          </button>
          <button onClick={() => setStep(1)} className="w-full">Back</button>
        </div>
      )}
    </main>
  )
}