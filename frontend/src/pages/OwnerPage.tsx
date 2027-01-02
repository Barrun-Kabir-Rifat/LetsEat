import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { api, getToken } from '../services/api'
import { Manager } from './AdminPage'
import AdminOrders from '../components/AdminOrders'
import DailyReport from '../components/DailyReport'
import OwnerRiders from '../components/OwnerRiders'
import { RestaurantLocations } from '../components/Location'

export default function OwnerPage() {
  const [tab, setTab] = useState('Orders')
  const [restaurantId, setRestaurantId] = useState('')
  const [restaurants, setRestaurants] = useState<any[]>([])
  const [categories, setCategories] = useState<any[]>([])

  useEffect(() => {
    if (!getToken()) return
    api('/my/restaurants').then((r) => setRestaurants(r.data ?? [])).catch(() => {})
    api('/categories').then((r) => setCategories(r.data ?? [])).catch(() => {})
  }, [tab])

  if (!getToken()) return <Navigate to="/login" replace />

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <nav className="mb-8 flex flex-wrap gap-2">
        {['Orders', 'Report', 'My restaurants', 'Menu','Riders','Location'].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 ${tab === t ? 'bg-orange-600 text-white' : 'bg-white'}`}>{t}</button>
        ))}
      </nav>

      {tab === 'Orders' && <AdminOrders path="/my/orders" />}
      {tab === 'Report' && <DailyReport owner />}
       {tab === 'Riders' && <OwnerRiders restaurants={restaurants} />}
      {tab === 'Location' && <RestaurantLocations restaurants={restaurants} />}
      {tab === 'My restaurants' && (
        <Manager noDelete list="/my/restaurants" create="/my/restaurants" item="/my/restaurants"
          photo="/restaurants" fields={[
            { name: 'name' }, { name: 'address' },
            { name: 'phone', optional: true }, { name: 'description', optional: true },
          ]} />
      )}

      {tab === 'Menu' && (
        <>
          <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)}
            aria-label="Restaurant" className="mb-5 rounded-lg border border-gray-300 bg-white p-2">
            <option value="">Choose your restaurant</option>
            {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.address}</option>)}
          </select>
          {restaurantId && (
            <Manager key={restaurantId} list={`/restaurants/${restaurantId}/menu-items`}
              create={`/restaurants/${restaurantId}/menu-items`} item="/menu-items"
              photo="/menu-items" fields={[
                { name: 'name' }, { name: 'category_id', type: 'select', options: categories },
                { name: 'price', type: 'number' }, { name: 'description', optional: true },
                { name: 'is_available', type: 'checkbox' },
              ]} />
          )}
        </>
      )}
    </main>
  )
}