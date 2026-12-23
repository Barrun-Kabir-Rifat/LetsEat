import { useState, type ComponentProps } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../services/api'

export default function ResetPasswordPage() {
  const [params] = useSearchParams()
  const token = params.get('token') ?? ''
  const [error, setError] = useState('')
  const [done, setDone] = useState(false)

  const submit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    setError('')
    const form = new FormData(e.currentTarget)
    const password = form.get('password')
    if (password !== form.get('confirm')) {
      setError('The passwords do not match')
      return
    }
    try {
      await api('/reset-password', 'POST', { token, password })
      setDone(true)
    } catch (err) {
      setError((err as Error).message)
    }
  }

  if (done) {
    return (
      <p className="p-8 text-center">
        Password changed. <Link to="/login" className="text-orange-600">Log in</Link>
      </p>
    )
  }

  const input = 'w-full rounded-lg border border-gray-300 p-3'
  return (
    <form onSubmit={submit} className="mx-auto mt-12 max-w-sm space-y-4 rounded-2xl bg-white p-8">
      <h1 className="text-2xl font-bold">Set a new password</h1>
      <input name="password" type="password" placeholder="New password" aria-label="New password"
        required minLength={8} className={input} />
      <input name="confirm" type="password" placeholder="Repeat password" aria-label="Repeat password"
        required minLength={8} className={input} />
      {error && <p className="text-red-600">{error}</p>}
      <button className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white">
        Change password
      </button>
    </form>
  )
}