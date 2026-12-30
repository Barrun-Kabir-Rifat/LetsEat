import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { api } from '../services/api'

export default function NotificationBell() {
  const [list, setList] = useState<any[]>([])
  const [open, setOpen] = useState(false)

  useEffect(() => {
    const load = () => api('/notifications').then((r) => setList(r.data ?? [])).catch(() => {})
    load()
    const timer = setInterval(load, 10000)
    return () => clearInterval(timer)
  }, [])

  const unread = list.filter((n) => !n.is_read).length

  function toggle() {
    setOpen(!open)
    if (!open && unread > 0) {
      api('/notifications/read', 'POST')
        .then(() => setList((old) => old.map((n) => ({ ...n, is_read: true }))))
        .catch(() => {})
    }
  }

  return (
    <div className="relative">
      <button onClick={toggle} aria-label={`Notifications, ${unread} unread`} className="relative flex">
        <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9M10 21h4" />
        </svg>
        {unread > 0 && (
          <span className="absolute -right-2 -top-2 rounded-full bg-red-600 px-1.5 text-xs text-white">{unread}</span>
        )}
      </button>
      {open && (
        <ul className="absolute right-0 z-20 mt-2 max-h-96 w-72 overflow-y-auto rounded-xl bg-white shadow-lg">
          {list.length === 0 && <li className="p-4">No notifications yet.</li>}
          {list.map((n) => (
            <li key={n.id} className="border-b border-gray-100">
              <Link to={n.link} onClick={() => setOpen(false)} className="block p-3">
                {n.message}
                <span className="block text-xs text-gray-500">{new Date(n.created_at).toLocaleString()}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}