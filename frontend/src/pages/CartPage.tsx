import { useEffect, useState, type ComponentProps } from 'react'
import { Link, useNavigate } from 'react-router'
import { api, getToken } from '../services/api'
import { getCart, saveCart } from '../services/cart'
import MapPicker, { savedPoint, savePoint } from '../components/MapPicker'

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
  const [charges, setCharges] = useState({ delivery: 0, percent: 0, platform: 0 })
  const [promos, setPromos] = useState<any[]>([])
  const [code, setCode] = useState('')
  const [point, setPoint] = useState(savedPoint)
  const [quote, setQuote] = useState<any>(null)
  const [pinned, setPinned] = useState(false) // does the restaurant have a location?

  useEffect(() => {
    api('/charges').then(setCharges).catch((e) => setMessage(e.message))
    api('/promos').then((r) => setPromos(r.data ?? [])).catch(() => {})
  }, [])

  // fill in saved details from the profile
  useEffect(() => {
    if (getToken()) {
      api('/me').then((p) => setDetails({ phone: p.phone, address: p.address })).catch(() => {})
    }
  }, [])

  useEffect(() => {
    api('/locations')
      .then((r) => setPinned(r.data.some((x: any) => x.id === cart.restaurantId)))
      .catch(() => {})
  }, [cart.restaurantId])

  useEffect(() => {
    setQuote(null)
    if (!point || !cart.restaurantId) return
    let cancelled = false
    api(`/delivery-quote?restaurant_id=${cart.restaurantId}&lat=${point.lat}&lng=${point.lng}`)
      .then((q) => { if (!cancelled) setQuote(q) })
      .catch((e) => { if (!cancelled) setMessage(e.message) })
    return () => { cancelled = true }
  }, [point, cart.restaurantId])

  function change(id: number, by: number) {
    const items = cart.items
      .map((i) => i.menu_item_id === id ? { ...i, quantity: Math.min(i.quantity + by, 50) } : i)
      .filter((i) => i.quantity > 0)
    saveCart({ ...cart, items })
    setCart({ ...cart, items })
  }

  const saveDetails: NonNullable<ComponentProps<'form'>['onSubmit']> = (e) => {
    e.preventDefault()
    if (pinned && !quote) return setMessage('Choose your location on the map')
    setMessage('')
    setStep(2)
  }

  const food = cart.items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0)
  const service = Math.round(food * charges.percent) / 100
  const delivery: number = quote?.delivery ?? charges.delivery

  // the backend calculates the real amounts; this only previews them
  const eligible = promos.filter((p) => !p.restaurant_id || p.restaurant_id === cart.restaurantId)
  const promo = eligible.find((p) => p.code === code)
  const discount = promo && food >= promo.min_food
    ? Math.min(Math.round(food * promo.percent) / 100, promo.max_discount) : 0
  const total = (food + delivery + service + charges.platform - discount).toFixed(2)

  async function placeOrder() {
    setSending(true)
    setMessage('')
    try {
      const result = await api('/orders', 'POST', {
        ...details, payment_method: method,
        latitude: point?.lat, longitude: point?.lng,
        promo_code: discount > 0 ? code : '',
        restaurant_id: cart.restaurantId, items: cart.items,
      })
      saveCart({ restaurantId: 0, items: [] })
      navigate(method === 'online' ? `/pay/${result.id}` : '/orders')
    } catch (e) {
      setMessage((e as Error).message)
      setSending(false)
    }
  }

  const summary = (
    <div className="mb-4 rounded-lg bg-white p-4">
      <p className="flex justify-between"><span>Food</span><span>৳{food.toFixed(2)}</span></p>
      <p className="flex justify-between">
        <span>Delivery charge{quote?.distance_km != null && ` (${quote.distance_km} km)`}</span>
        <span>৳{delivery.toFixed(2)}</span>
      </p>
      <p className="flex justify-between">
        <span>Service charge ({charges.percent}%)</span><span>৳{service.toFixed(2)}</span>
      </p>
      <p className="flex justify-between"><span>Platform fee</span><span>৳{charges.platform.toFixed(2)}</span></p>
      {discount > 0 && (
        <p className="flex justify-between text-green-700">
          <span>Promo {code}</span><span>−৳{discount.toFixed(2)}</span>
        </p>
      )}
      <p className="mt-2 flex justify-between border-t border-gray-200 pt-2 font-bold">
        <span>Total</span><span>৳{total}</span>
      </p>
    </div>
  )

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

      {message && <p className="mb-4 text-red-600">{message}</p>}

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
          {summary}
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
          <MapPicker value={point}
            onChange={(p) => { setMessage(''); setPoint(p); savePoint(p) }} />
          {summary}
          <button className={button}>Continue to payment</button>
          <button type="button" onClick={() => setStep(0)} className="w-full">Back</button>
        </form>
      )}

      {step === 2 && (
        <div className="space-y-3">
          <p>Deliver to: {details.address}, {details.phone}</p>
          <select value={code} onChange={(e) => setCode(e.target.value)} aria-label="Promo" className={input}>
            <option value="">No promo</option>
            {eligible.map((p) => (
              <option key={p.id} value={p.code} disabled={food < p.min_food}>
                {p.code}: {p.percent}% off, up to ৳{p.max_discount} (min ৳{p.min_food})
              </option>
            ))}
          </select>
          {summary}
          {[['cod', 'Cash on delivery'], ['online', 'Pay online (demo)']].map(([value, label]) => (
            <label key={value} className="block rounded-lg border border-gray-300 bg-white p-4">
              <input type="radio" checked={method === value} onChange={() => setMethod(value)} /> {label}
            </label>
          ))}
          <button onClick={placeOrder} disabled={sending} className={button}>
            {method === 'online' ? 'Continue to pay' : 'Place order'} ৳{total}
          </button>
          <button onClick={() => setStep(1)} className="w-full">Back</button>
        </div>
      )}
    </main>
  )
}