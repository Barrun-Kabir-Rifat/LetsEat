import { useEffect, useState } from 'react'
import { api } from '../services/api'
import MapPicker, { savedPoint, savePoint, type Point } from './MapPicker'

// for customers, on the home page
export function LocationBar() {
  const [point, setPoint] = useState(savedPoint)
  const [open, setOpen] = useState(false)
  return (
    <div className="mb-4">
      <button onClick={() => setOpen(!open)} className="text-orange-600">
        {open ? 'Close map' : point ? 'Change my location' : 'Set my location to see distances'}
      </button>
      {open && <MapPicker value={point} onChange={(p) => { setPoint(p); savePoint(p) }} />}
    </div>
  )
}

export function Distance({ restaurantId }: { restaurantId: number }) {
  const [text, setText] = useState('')
  useEffect(() => {
    const load = () => {
      const p = savedPoint()
      if (!p) return
      api(`/delivery-quote?restaurant_id=${restaurantId}&lat=${p.lat}&lng=${p.lng}`)
        .then((q) => setText(q.distance_km === null ? '' : `${q.distance_km} km away, delivery ৳${q.delivery}`))
        .catch(() => setText(''))
    }
    load()
    window.addEventListener('location-changed', load)
    return () => window.removeEventListener('location-changed', load)
  }, [restaurantId])
  return text ? <p className="text-sm text-gray-500">{text}</p> : null
}

// for owners and admins
export function RestaurantLocations({ restaurants }: { restaurants: any[] }) {
  const [id, setId] = useState('')
  const [points, setPoints] = useState<any[]>([])
  const [point, setPoint] = useState<Point | null>(null)
  const [message, setMessage] = useState('')

  useEffect(() => { api('/locations').then((r) => setPoints(r.data)).catch(() => {}) }, [])

  function choose(next: string) {
    const found = points.find((p) => String(p.id) === next)
    setId(next)
    setPoint(found ? { lat: found.latitude, lng: found.longitude } : null)
    setMessage('')
  }

  async function save() {
    try {
      const body = { latitude: point!.lat, longitude: point!.lng }
      const result = await api(`/restaurants/${id}/location`, 'PUT', body)
      setPoints([...points.filter((p) => String(p.id) !== id), { id: Number(id), ...body }])
      setMessage(result.message)
    } catch (e) {
      setMessage((e as Error).message)
    }
  }

  return (
    <div className="space-y-3">
      <select value={id} onChange={(e) => choose(e.target.value)} aria-label="Restaurant"
        className="rounded-lg border border-gray-300 bg-white p-2">
        <option value="">Choose restaurant</option>
        {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}, {r.address}</option>)}
      </select>
      {id && (
        <>
          <MapPicker key={id} value={point} onChange={setPoint} />
          <button onClick={save} disabled={!point}
            className="rounded-lg bg-orange-600 px-4 py-2 text-white disabled:opacity-50">Save location</button>
        </>
      )}
      {message && <p>{message}</p>}
    </div>
  )
}