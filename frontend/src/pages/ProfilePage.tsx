import { useEffect, useState, type ComponentProps } from 'react'
import { Navigate } from 'react-router'
import { api, getToken } from '../services/api'

export default function ProfilePage() {
  const [profile, setProfile] = useState<any>(null)
  const [message, setMessage] = useState('')

  const load = () => api('/me').then(setProfile).catch((e) => setMessage(e.message))
  useEffect(() => { if (getToken()) load() }, [])

  if (!getToken()) return <Navigate to="/login" replace />
  if (!profile) return <p className="p-8">{message || 'Loading…'}</p>

  const save: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    try {
      await api('/me', 'PUT', Object.fromEntries(new FormData(e.currentTarget)))
      setMessage('Profile saved')
      window.dispatchEvent(new Event('profile-changed'))
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  // a file needs its own request, because api() only sends JSON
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
    setMessage(json.message ?? 'Upload failed')
    if (res.ok) {
      await load()
      window.dispatchEvent(new Event('profile-changed'))
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 p-3'
  return (
    <main className="mx-auto max-w-md px-6 py-10">
      <div className="space-y-4 rounded-2xl bg-white p-8">
        <div className="text-center">
          {profile.avatar ? (
            <img src={profile.avatar} alt="Your profile" className="mx-auto h-28 w-28 rounded-full object-cover" />
          ) : (
            <div className="mx-auto flex h-28 w-28 items-center justify-center rounded-full bg-orange-100 text-4xl">
              {profile.username[0].toUpperCase()}
            </div>
          )}
          <label className="mt-3 inline-block cursor-pointer text-orange-600">
            Change picture
            <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only"
              onChange={(e) => { upload(e.target.files?.[0]); e.target.value = '' }} />
          </label>
          <h1 className="text-2xl font-bold">{profile.username}</h1>
          <p className="text-gray-500">{profile.email}</p>
          <p className="capitalize text-gray-500">{profile.role}</p>
        </div>

        <form onSubmit={save} className="space-y-3">
          <input name="full_name" defaultValue={profile.full_name} placeholder="Full name"
            aria-label="Full name" maxLength={100} className={input} />
          <input name="phone" type="tel" defaultValue={profile.phone} placeholder="Phone"
            aria-label="Phone" maxLength={20} className={input} />
          <textarea name="address" defaultValue={profile.address} placeholder="Address"
            aria-label="Address" maxLength={500} className={input} />
          <button className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white">Save</button>
        </form>
        {message && <p className="text-center">{message}</p>}
      </div>
    </main>
  )
}