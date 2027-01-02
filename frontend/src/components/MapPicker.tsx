import { useEffect, useRef, useState } from 'react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type Point = { lat: number; lng: number }

// the customer's location is remembered in this browser
export function savedPoint(): Point | null {
  try {
    return JSON.parse(localStorage.getItem('location') ?? 'null')
  } catch {
    return null
  }
}

export function savePoint(point: Point) {
  localStorage.setItem('location', JSON.stringify(point))
  window.dispatchEvent(new Event('location-changed'))
}

export default function MapPicker({ value, onChange }: { value: Point | null; onChange: (p: Point) => void }) {
  const box = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map | null>(null)
  const marker = useRef<L.CircleMarker | null>(null)
  const change = useRef(onChange)
  change.current = onChange
  const [message, setMessage] = useState('')

  useEffect(() => {
    const m = L.map(box.current!).setView([23.8103, 90.4125], 12) // Dhaka
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '© OpenStreetMap contributors',
    }).addTo(m)
    m.on('click', (e) => change.current({ lat: e.latlng.lat, lng: e.latlng.lng }))
    map.current = m
    return () => { m.remove(); map.current = null; marker.current = null }
  }, [])

  useEffect(() => {
    if (!map.current || !value) return
    marker.current?.remove()
    marker.current = L.circleMarker(value, { radius: 10, color: '#ea580c', fillOpacity: 0.8 }).addTo(map.current)
    map.current.setView(value, Math.max(map.current.getZoom(), 15))
  }, [value?.lat, value?.lng])

  function locate() {
    setMessage('Finding you…')
    navigator.geolocation.getCurrentPosition(
      (p) => { setMessage(''); change.current({ lat: p.coords.latitude, lng: p.coords.longitude }) },
      () => setMessage('Could not get your location. Tap the map instead.'),
    )
  }

  return (
    <div>
      <button type="button" onClick={locate} className="mb-2 text-orange-600">Use my current location</button>
      <span className="ml-2 text-sm text-gray-500">or tap the map</span>
      <div ref={box} className="relative z-0 h-72 rounded-xl" />
      {message && <p className="text-sm">{message}</p>}
    </div>
  )
}