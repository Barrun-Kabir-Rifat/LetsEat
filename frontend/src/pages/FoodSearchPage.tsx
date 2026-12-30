import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../services/api'
import { Photo } from '../components/Photo'


export default function FoodSearchPage() {
  const [name, setName] = useState('')
  const [category, setCategory] = useState('')
  const [restaurant, setRestaurant] = useState('')
  const [available, setAvailable] = useState('true')
  const [categories, setCategories] = useState<any[]>([])
  const [restaurants, setRestaurants] = useState<any[]>([])
  const [items, setItems] = useState<any[] | null>(null)
  const [error, setError] = useState('')

  useEffect(() => {
    api('/categories').then((r) => setCategories(r.data ?? [])).catch(() => {})
    api('/restaurants').then((r) => setRestaurants(r.data ?? [])).catch(() => {})
  }, [])

  useEffect(() => {
    let cancelled = false
    const query = new URLSearchParams({ name, available })
    if (category) query.set('category_id', category)
    if (restaurant) query.set('restaurant_id', restaurant)

    api(`/menu-items/search?${query}`)
      .then((r) => { if (!cancelled) { setItems(r.data ?? []); setError('') } })
      .catch((e) => { if (!cancelled) setError(e.message) })

    // ignore the answer if the filters changed in the meantime
    return () => { cancelled = true }
  }, [name, category, restaurant, available])

  const input = 'rounded-lg border border-gray-300 bg-white p-3'
  return (
    <main className="mx-auto max-w-6xl px-6 py-10">
      <h1 className="mb-5 text-3xl font-bold">Find food</h1>
      <div className="mb-6 flex flex-wrap gap-3">
        <input value={name} onChange={(e) => setName(e.target.value)}
          placeholder="Food name" aria-label="Food name" className={input} />
        <select value={category} onChange={(e) => setCategory(e.target.value)}
          aria-label="Category" className={input}>
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>
        <select value={restaurant} onChange={(e) => setRestaurant(e.target.value)}
          aria-label="Restaurant" className={input}>
          <option value="">All restaurants</option>
          {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
        </select>
        <select value={available} onChange={(e) => setAvailable(e.target.value)}
          aria-label="Availability" className={input}>
          <option value="true">Available</option>
          <option value="false">Unavailable</option>
        </select>
      </div>

      {error && <p className="text-red-600">{error}</p>}
      {items?.length === 0 && <p>No food matches these filters.</p>}

      <div className="grid gap-5 md:grid-cols-2">
        {items?.map((i) => (
          <Link key={i.id} to={`/restaurants/${i.restaurant_id}`}
            className="rounded-xl border border-gray-200 bg-white p-6">
              <Photo path={`/menu-items/${i.id}/image`} />
            <h2 className="text-xl font-bold">{i.name}</h2>
            <p className="text-gray-500">{i.restaurant_name}, {i.category_name}</p>
            <p className="mt-2">{i.description}</p>
            <p className="mt-3 text-xl font-bold text-orange-600">৳{i.price}</p>
          </Link>
        ))}
      </div>
    </main>
  )
}