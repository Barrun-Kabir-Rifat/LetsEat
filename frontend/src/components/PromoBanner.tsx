import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../services/api'

export default function PromoBanner() {
  const [promos, setPromos] = useState<any[]>([])

  useEffect(() => {
    api('/promos').then((r) => setPromos(r.data)).catch(() => {})
  }, [])

  return (
    <div className="mb-6 flex gap-4 overflow-x-auto">
      {promos.map((p) => (
        <Link key={p.id} to={p.restaurant_id ? `/restaurants/${p.restaurant_id}` : '/'}
          className="min-w-60 rounded-xl bg-orange-600 p-4 text-white">
          <p className="text-xl font-bold">{p.percent}% off</p>
          <p>Use code <strong>{p.code}</strong></p>
          <p className="text-sm">{p.restaurant}, up to ৳{p.max_discount}</p>
        </Link>
      ))}
    </div>
  )
}