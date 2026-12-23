import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { api, getToken } from '../services/api'

// Reads the role from the token. This only decides what to show;
// the backend does the real permission check.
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
        {getRole() === 'admin' && <Link to="/admin">Manage</Link>}
        {getToken() ? (
          <button onClick={logout}>Log out</button>
        ) : (
          <Link to="/login">Log in</Link>
        )}
      </header>
      <Outlet />
    </div>
  )
}