import { api } from '../services/api'
import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router'
import type { Restaurant } from '../types/restaurant'
import type { MenuItem } from '../types/menuItem'
import { Photo } from '../components/Photo'
//import { addToCart } from '../services/cart'
import { addToCart, getCart, saveCart } from '../services/cart'
import { Distance } from '../components/Location'
import {
  getRestaurantById,
  getMenuItems,
} from '../services/restaurantService'

function RestaurantDetails({ id }: { id: string }) {
  const [restaurant, setRestaurant] = useState<Restaurant | null>(null)
  const [menuItems, setMenuItems] = useState<MenuItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
    const [categories, setCategories] = useState<Record<number, string>>({})
      const [cart, setCart] = useState(getCart)

  const quantityOf = (itemId: number) =>
    cart.items.find((i) => i.menu_item_id === itemId)?.quantity ?? 0

  function removeOne(itemId: number) {
    const items = cart.items
      .map((i) => i.menu_item_id === itemId ? { ...i, quantity: i.quantity - 1 } : i)
      .filter((i) => i.quantity > 0)
    saveCart({ ...cart, items })
    setCart({ ...cart, items })
  }

  useEffect(() => {
    api('/categories')
      .then((r) => setCategories(Object.fromEntries(
        (r.data ?? []).map((c: any) => [c.id, c.name]))))
      .catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false

    async function loadData() {
      try {
        const [restaurantData, menuData] = await Promise.all([
          getRestaurantById(id),
          getMenuItems(id),
        ])

        if (!cancelled) {
          setRestaurant(restaurantData)
          setMenuItems(menuData)
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load restaurant information.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadData()

    return () => {
      cancelled = true
    }
  }, [id])

  if (loading) return <p className="p-8">Loading...</p>

  if (error) return <p className="p-8 text-red-600">{error}</p>

  if (!restaurant) return <p className="p-8">Restaurant not found</p>

  return (
    <div className="min-h-screen bg-orange-50">
      <main className="mx-auto max-w-6xl px-6 py-10">

        <Link to="/" className="font-medium text-orange-600">
          ← Back to restaurants
        </Link>

        <section className="mt-6 rounded-2xl bg-white p-8 shadow-sm">
          <Photo path={`/restaurants/${restaurant.id}/image`} />
          <h1 className="text-4xl font-bold">
            {restaurant.name}
          </h1>
          <Distance restaurantId={restaurant.id} />

          <p className="mt-2 text-gray-500">
            {restaurant.address}
          </p>

          <p className="mt-4 text-gray-700">
            {restaurant.description}
          </p>

          {restaurant.phone && (
            <p className="mt-2">Phone: {restaurant.phone}</p>
          )}
        </section>

        <h2 className="mb-6 mt-10 text-2xl font-bold">
          Food Menu
        </h2>

        {menuItems.length === 0 && (
          <p>No menu items found.</p>
        )}

        <div className="grid gap-5 md:grid-cols-2">
          {menuItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-gray-200 bg-white p-6"
            >
              <Photo path={`/menu-items/${item.id}/image`} />
              <h3 className="text-xl font-bold">
                {item.name}
              </h3>
            <p className="text-sm text-gray-500">{categories[item.category_id]}</p>

              <p className="mt-2 text-gray-500">
                {item.description}
              </p>

              <p className="mt-4 text-xl font-bold text-orange-600">
                ৳{item.price}
              </p>

              <p className={`mt-2 text-sm ${
                item.is_available
                  ? 'text-green-600'
                  : 'text-red-600'
              }`}>
                {item.is_available ? 'Available' : 'Unavailable'}
              </p>
              {item.is_available && (quantityOf(item.id) === 0 ? (
                <button
                  onClick={() => { if (addToCart(item.restaurant_id, item)) setCart(getCart()) }}
                  className="mt-4 rounded-lg bg-orange-600 px-4 py-2 text-white"
                >
                  Add to cart
                </button>
              ) : (
                <div className="mt-4 flex items-center gap-4">
                  <button onClick={() => removeOne(item.id)} aria-label={`One less ${item.name}`}
                    className="h-10 w-10 rounded-full border text-xl">−</button>
                  <span className="text-lg font-bold">{quantityOf(item.id)}</span>
                  <button
                    onClick={() => { if (addToCart(item.restaurant_id, item)) setCart(getCart()) }}
                    aria-label={`One more ${item.name}`}
                    className="h-10 w-10 rounded-full bg-orange-600 text-xl text-white">+</button>
                </div>
              ))}
            </div>
          ))}
        </div>

      </main>
            {cart.items.length > 0 && (
        <Link to="/cart"
          className="fixed inset-x-4 bottom-4 mx-auto flex max-w-xl justify-between rounded-xl bg-orange-600 p-4 font-semibold text-white shadow-lg">
          <span>{cart.items.reduce((n, i) => n + i.quantity, 0)} items in cart</span>
          <span>Checkout ৳{cart.items.reduce((n, i) => n + Number(i.price) * i.quantity, 0).toFixed(2)}</span>
        </Link>
      )}
    </div>
  )
}

function RestaurantPage() {
  const { id } = useParams()

  if (!id) return <p>Invalid restaurant ID.</p>

  return <RestaurantDetails key={id} id={id} />
}

export default RestaurantPage