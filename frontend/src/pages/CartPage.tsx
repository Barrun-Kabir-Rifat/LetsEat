import { useState, type ComponentProps } from 'react'
import { Link } from 'react-router'
import { api, getToken } from '../services/api'
import { getCart, saveCart } from '../services/cart'

export default function CartPage() {
  const [cart, setCart] = useState(getCart)
  const [message, setMessage] = useState('')
  const [sending, setSending] = useState(false)

  function update(items: typeof cart.items) {
    const next = { ...cart, items }
    saveCart(next)
    setCart(next)
  }

  function change(id: number, by: number) {
    update(cart.items
      .map((i) => i.menu_item_id === id ? { ...i, quantity: Math.min(i.quantity + by, 50) } : i)
      .filter((i) => i.quantity > 0))
  }

  const order: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    const details = Object.fromEntries(new FormData(e.currentTarget))
    setSending(true)
    setMessage('')
    try {
      await api('/orders', 'POST', {
        ...details, restaurant_id: cart.restaurantId, items: cart.items,
      })
      update([])
      setMessage('Order placed. You will pay cash on delivery.')
    } catch (err) {
      setMessage((err as Error).message)
    }
    setSending(false)
  }

  const total = cart.items.reduce((sum, i) => sum + Number(i.price) * i.quantity, 0)
  const input = 'w-full rounded-lg border border-gray-300 bg-white p-3'

  return (
    <main className="mx-auto max-w-2xl px-6 py-10">
      <h1 className="mb-5 text-3xl font-bold">Your cart</h1>
      {message && <p className="mb-4">{message}</p>}
      {cart.items.length === 0 ? (
        <p>Your cart is empty. <Link to="/" className="text-orange-600">Browse restaurants</Link></p>
      ) : (
        <>
          <ul className="divide-y divide-gray-200 rounded-xl bg-white">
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
          <p className="my-4 text-right text-xl font-bold">Total: ৳{total.toFixed(2)}</p>

          {getToken() ? (
            <form onSubmit={order} className="space-y-3">
              <input name="phone" type="tel" placeholder="Phone number" aria-label="Phone number"
                required minLength={6} maxLength={20} className={input} />
              <textarea name="address" placeholder="Delivery address" aria-label="Delivery address"
                required maxLength={500} className={input} />
              <button disabled={sending}
                className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white disabled:opacity-50">
                {sending ? 'Placing order…' : 'Place order (cash on delivery)'}
              </button>
            </form>
          ) : (
            <Link to="/login" className="text-orange-600">Log in to place your order</Link>
          )}
        </>
      )}
    </main>
  )
}