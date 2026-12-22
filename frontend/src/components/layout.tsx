import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import { api, getToken } from '../services/api'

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
        {getToken() ? (
          <>
            <Link to="/admin">Manage</Link>
            <button onClick={logout}>Log out</button>
          </>
        ) : (
          <Link to="/login">Admin login</Link>
        )}
      </header>
      <Outlet />
    </div>
  )
}