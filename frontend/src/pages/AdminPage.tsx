import { useCallback, useEffect, useState, type ComponentProps } from 'react'
import { Navigate } from 'react-router'
import { api, getToken } from '../services/api'
import AdminOrders from '../components/AdminOrders'
import DailyReport from '../components/DailyReport'
import { PhotoUpload } from '../components/Photo'
import AdminPromos from '../components/AdminPromos'
import AdminSupport from '../components/AdminSupport'
import { RestaurantLocations } from '../components/Location'

type Submit = NonNullable<ComponentProps<'form'>['onSubmit']>
type Row = Record<string, any>
type Field = { name: string; type?: 'checkbox' | 'number' | 'select'; optional?: boolean; options?: Row[] }
type ManagerProps = {
  list: string
  create: string
  item: string
  fields: Field[]
  noDelete?: boolean
  photo?: string
}
const input = 'rounded-lg border border-gray-300 bg-white p-2'

// One list + form, reused for restaurants, categories and menu items
export function Manager({ list, create, item, fields, noDelete, photo }: ManagerProps) {
  const [rows, setRows] = useState<Row[]>([])
  const [editing, setEditing] = useState<Row | null>(null)
  const [error, setError] = useState('')
  const [version, setVersion] = useState(0) // resets the form

  const load = useCallback(
    () => api(list).then((r) => setRows(r.data ?? [])).catch((e) => setError(e.message)),
    [list],
  )
  useEffect(() => { load() }, [load])

  async function run(action: () => Promise<unknown>) {
    try {
      setError('')
      await action()
      await load()
      return true
    } catch (e) {
      setError((e as Error).message)
      return false
    }
  }

  const save: Submit = async (e) => {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    const body: Row = {}
    for (const f of fields) {
      const value = String(form.get(f.name) ?? '').trim()
      body[f.name] = f.type === 'checkbox' ? form.has(f.name)
        : f.type === 'select' ? Number(value)
        : value || null
    }
    const ok = await run(() =>
      editing ? api(`${item}/${editing.id}`, 'PUT', body) : api(create, 'POST', body))
    if (ok) { setEditing(null); setVersion((v) => v + 1) }
  }

  return (
    <>
      <form key={`${editing?.id}-${version}`} onSubmit={save} className="mb-6 flex flex-wrap items-center gap-3">
        {fields.map((f) => {
          const label = f.name.replace('_id', '').replace('is_', '')
          if (f.type === 'checkbox') return (
            <label key={f.name}>
              <input type="checkbox" name={f.name} defaultChecked={editing?.[f.name] ?? true} /> {label}
            </label>
          )
          if (f.type === 'select') return (
            <select key={f.name + f.options!.length} name={f.name} required aria-label={label}
              defaultValue={editing?.[f.name] ?? ''} className={input}>
              <option value="">Choose {label}</option>
              {f.options!.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
            </select>
          )
          return (
            <input key={f.name} name={f.name} placeholder={label} aria-label={label} required={!f.optional}
              type={f.type ?? 'text'} step="0.01" min="0.01" defaultValue={editing?.[f.name] ?? ''} className={input} />
          )
        })}
        <button className="rounded-lg bg-orange-600 px-4 py-2 text-white">{editing ? 'Save changes' : 'Add'}</button>
        {editing && <button type="button" onClick={() => setEditing(null)}>Cancel</button>}
      </form>
      {error && <p className="mb-3 text-red-600">{error}</p>}
      {rows.length === 0 && <p>Nothing here yet.</p>}
      <ul className="divide-y divide-gray-200 rounded-xl bg-white">
        {rows.map((row) => (
          <li key={row.id} className="flex flex-wrap items-center gap-4 p-4">
            <span className="mr-auto">
              {row.name}{row.price && `, ৳${row.price}`}{row.is_active === false && ' (not live yet)'}
            </span>
            {'is_available' in row && (
              <button onClick={() => run(() =>
                api(`${item}/${row.id}/availability`, 'PATCH', { is_available: !row.is_available }))}>
                {row.is_available ? 'Mark unavailable' : 'Mark available'}
              </button>
            )}
            {photo && <PhotoUpload path={`${photo}/${row.id}/image`} />}
            <button onClick={() => setEditing(row)}>Edit</button>
            {!noDelete && (
              <button className="text-red-600" onClick={() => {
                if (confirm(`Delete ${row.name}?`)) run(() => api(`${item}/${row.id}`, 'DELETE'))
              }}>Delete</button>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}

function Register() {
  const [message, setMessage] = useState('')
  const submit: Submit = async (e) => {
    e.preventDefault()
    const form = e.currentTarget
    try {
      await api('/admin/register', 'POST', Object.fromEntries(new FormData(form)))
      setMessage('Admin added.')
      form.reset()
    } catch (err) {
      setMessage((err as Error).message)
    }
  }
  return (
    <form onSubmit={submit} className="flex flex-wrap gap-3">
      <input name="username" placeholder="username" aria-label="username" required className={input} />
      <input name="password" type="password" placeholder="password" aria-label="password"
        required minLength={8} className={input} />
      <button className="rounded-lg bg-orange-600 px-4 py-2 text-white">Add admin</button>
      <p className="w-full">{message}</p>
    </form>
  )
}

export default function AdminPage() {
  const [tab, setTab] = useState('Orders')
  const [restaurantId, setRestaurantId] = useState('')
  const [restaurants, setRestaurants] = useState<Row[]>([])
  const [categories, setCategories] = useState<Row[]>([])

  useEffect(() => {
    api('/restaurants').then((r) => setRestaurants(r.data ?? [])).catch(() => {})
    api('/categories').then((r) => setCategories(r.data ?? [])).catch(() => {})
  }, [tab])

  if (!getToken()) return <Navigate to="/login" replace />

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <nav className="mb-8 flex flex-wrap gap-2">
        {['Orders','Support', 'Report','Promos', 'Restaurants','Location', 'Categories', 'Menu items', 'Admins'].map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`rounded-full px-4 py-2 ${tab === t ? 'bg-orange-600 text-white' : 'bg-white'}`}>{t}</button>
        ))}
      </nav>

      {tab === 'Orders' && <AdminOrders />}
      {tab === 'Support' && <AdminSupport />}
      {tab === 'Report' && <DailyReport />}
      {tab === 'Promos' && <AdminPromos />}
      {tab === 'Location' && <RestaurantLocations restaurants={restaurants} />}
      {tab === 'Restaurants' && (
        <Manager key={tab} list="/restaurants" create="/restaurants" item="/restaurants"
          photo="/restaurants" fields={[
            { name: 'name' }, { name: 'address' }, { name: 'phone', optional: true },
            { name: 'description', optional: true }, { name: 'is_active', type: 'checkbox' },
          ]} />
      )}
      {tab === 'Categories' && (
        <Manager key={tab} list="/categories" create="/categories" item="/categories" fields={[{ name: 'name' }]} />
      )}
      {tab === 'Menu items' && (
        <>
          <select value={restaurantId} onChange={(e) => setRestaurantId(e.target.value)}
            aria-label="Restaurant" className={`${input} mb-5`}>
            <option value="">Choose a restaurant</option>
            {restaurants.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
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
      {tab === 'Admins' && <Register />}
    </main>
  )
}