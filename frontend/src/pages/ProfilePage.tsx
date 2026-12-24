import { useEffect, useState, type ComponentProps } from 'react'
import { Navigate } from 'react-router'
import { api, getToken } from '../services/api'

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null)
  const [editing, setEditing] = useState(false)
  const [message, setMessage] = useState('')

  const load = () => api('/me').then(setProfile).catch((e) => setMessage(e.message))
  useEffect(() => { if (getToken()) load() }, [])

  if (!getToken()) return <Navigate to="/login" replace />
  if (!profile) return <p className="p-8">{message || 'Loading…'}</p>

  async function refresh(text: string) {
    await load()
    setMessage(text)
    window.dispatchEvent(new Event('profile-changed'))
  }

  const save: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    try {
      await api('/me', 'PUT', Object.fromEntries(new FormData(e.currentTarget)))
      await refresh('Profile saved')
      setEditing(false)
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  async function upload(file?: File) {
    if (!file) return
    const form = new FormData()
    form.append('avatar', file)
    const res = await fetch('/api/v1/me/avatar', {
      method: 'POST',
      headers: { Authorization: `Bearer ${getToken()}` },
      body: form,
    })
    const json = await res.json().catch(() => ({}))
    if (res.ok) await refresh('Picture saved')
    else setMessage(json.message ?? 'Upload failed')
  }

  const name = profile.full_name || profile.username
  const fields = [
    { key: 'full_name', label: 'Full name', max: 100 },
    { key: 'phone', label: 'Phone', max: 20 },
    { key: 'address', label: 'Address', max: 500 },
  ]

  return (
    <main className="mx-auto max-w-lg px-6 py-10">
      <div className="overflow-hidden rounded-2xl bg-white shadow-sm">
        <div className="h-28 bg-orange-600" />
        <div className="px-8 pb-8">
          <div className="-mt-14 text-center">
            {profile.avatar ? (
              <img src={profile.avatar} alt="Your profile"
                className="mx-auto h-28 w-28 rounded-full border-4 border-white object-cover" />
            ) : (
              <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full border-4 border-white bg-orange-100 text-4xl">
                {name[0].toUpperCase()}
              </div>
            )}
            <label className="mt-2 inline-block cursor-pointer text-sm text-orange-600">
              Change picture
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
                onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
            </label>
            <h1 className="mt-2 text-2xl font-bold">{name}</h1>
            <p className="text-gray-500">@{profile.username}</p>
            <span className="mt-2 inline-block rounded-full bg-orange-100 px-3 py-1 text-sm capitalize">
              {profile.role}
            </span>
          </div>

          {editing ? (
            <form onSubmit={save} className="mt-6 space-y-4">
              {fields.map((f) => (
                <label key={f.key} className="block text-sm text-gray-500">
                  {f.label}
                  <input name={f.key} defaultValue={profile[f.key]} maxLength={f.max}
                    className="mt-1 w-full rounded-lg border border-gray-300 p-3 text-base text-black" />
                </label>
              ))}
              <div className="flex gap-3">
                <button className="flex-1 rounded-lg bg-orange-600 p-3 font-semibold text-white">Save</button>
                <button type="button" onClick={() => setEditing(false)}
                  className="flex-1 rounded-lg border border-gray-300 p-3">Cancel</button>
              </div>
            </form>
          ) : (
            <>
              <dl className="mt-6 divide-y divide-gray-100">
                {[{ key: 'email', label: 'Email' }, ...fields].map((f) => (
                  <div key={f.key} className="flex justify-between gap-4 py-3">
                    <dt className="text-gray-500">{f.label}</dt>
                    <dd className="text-right break-all">{profile[f.key] || 'Not added'}</dd>
                  </div>
                ))}
              </dl>
              <button onClick={() => { setEditing(true); setMessage('') }}
                className="mt-4 w-full rounded-lg bg-orange-600 p-3 font-semibold text-white">
                Edit profile
              </button>
            </>
          )}
          {message && <p className="mt-4 text-center ">{message}</p>}
        </div>
      </div>
    </main>
  )
}