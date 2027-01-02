import { useEffect, useState } from 'react'
import type { Restaurant } from '../types/restaurant'
import { getRestaurants } from '../services/restaurantService'
import RestaurantCard from '../components/restaurantCard'
import PromoBanner from '../components/PromoBanner'
import { LocationBar } from '../components/Location'

function App() {
  const [restaurants, setRestaurants] = useState<Restaurant[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
    const [search, setSearch] = useState('')
   const shown = restaurants.filter((r) => r.is_active &&
    r.name.toLowerCase().includes(search.trim().toLowerCase()))

  useEffect(() => {
    let cancelled = false

    async function loadRestaurants() {
      try {
        const data = await getRestaurants()

        if (!cancelled) {
          setRestaurants(data)
        }
      } catch {
        if (!cancelled) {
          setError('Unable to load restaurants.')
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadRestaurants()

    return () => {
      cancelled = true
    }
  }, [])

  return (
    <div className="min-h-screen bg-orange-50">

      {/* <header className="bg-white px-8 py-5 shadow-sm">
        <h1 className="text-3xl font-bold text-orange-600">
          LetsEat
        </h1>
      </header> */}

      <main className="mx-auto max-w-7xl px-6 py-12">

        <section className="mb-12 py-10 text-center">
          <h2 className="text-4xl font-bold text-gray-900 md:text-6xl">
            Discover your next favorite meal.
          </h2>

          <p className="mt-5 text-lg text-gray-600">
            Explore restaurants, food categories and delicious menus.
          </p>
        </section>

        <section>
          <h2 className="mb-6 text-2xl font-bold text-gray-900">
            Explore restaurants
          </h2>
          <PromoBanner />
          <LocationBar />
                  <input value={search} onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name" aria-label="Search restaurants by name"
            className="mb-6 w-full max-w-md rounded-lg border border-gray-300 bg-white p-3" />
          {loading && <p>Loading restaurants...</p>}

          {error && (
            <p className="text-red-600">{error}</p>
          )}

          {!loading && !error && shown.length === 0 && (
            <p>No restaurants found.</p>
          )}

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shown.map((restaurant) => (
              <RestaurantCard
                key={restaurant.id}
                restaurant={restaurant}
              />
            ))}
          </div>
        </section>

      </main>
    </div>
  )
}

export default App