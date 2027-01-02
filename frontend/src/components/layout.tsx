import { useEffect, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { api, getToken } from '../services/api'
import NotificationBell from './NotificationBell'
import SupportChat from './SupportChat'

function getRole(): string | null {
  const token = getToken()
  if (!token) return null
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).role ?? null
  } catch {
    return null
  }
}

export default function Layout() {
  useLocation() // re-render after login or logout
  const navigate = useNavigate()
  const token = getToken()
  const [avatar, setAvatar] = useState('')

  useEffect(() => {
    const load = () => {
      if (!getToken()) return setAvatar('')
      api('/me').then((p) => setAvatar(p.avatar)).catch(() => {})
    }
    load()
    window.addEventListener('profile-changed', load)
    return () => window.removeEventListener('profile-changed', load)
  }, [token])

  async function logout() {
    await api('/admin/logout', 'POST').catch(() => {})
    localStorage.removeItem('token')
    navigate('/')
  }

  return (
    <div className="min-h-screen bg-orange-50">
      <header className="flex flex-wrap items-center gap-5 bg-white px-6 py-4 shadow-sm">
        <Link to="/" className="mr-auto text-3xl font-bold text-orange-600">LetsEat</Link>
        <Link to="/food">Find food</Link>
        <Link to="/cart" aria-label="Cart" title="Cart">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <circle cx="9" cy="20" r="1.5" />
            <circle cx="18" cy="20" r="1.5" />
            <path d="M2 3h3l2.5 12h11.5l2-8H6" />
          </svg>
        </Link>
        {token && <Link to="/orders">My orders</Link>}
        {getRole() === 'admin' && <Link to="/admin">Manage</Link>}
        {getRole() === 'owner' && <Link to="/my-restaurants">My restaurants</Link>}
        {getRole() === 'rider' && <Link to="/rider">Deliveries</Link>}
        
        {token ? (
          <>
                      <NotificationBell />
            <Link to="/profile" aria-label="My profile" title="My profile">
              {avatar ? (
                <img src={avatar} alt="" className="h-9 w-9 rounded-full object-cover" />
              ) : (
                <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor"
                  strokeWidth="2" aria-hidden="true">
                  <circle cx="12" cy="8" r="4" />
                  <path d="M4 21c0-4 4-6 8-6s8 2 8 6" />
                </svg>
              )}
            </Link>
            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <Link to="/login">Log in</Link>  
        )}
      </header>
      <Outlet />
{token && getRole() !== 'admin' && <SupportChat key={token} />}
    </div>
  )
}