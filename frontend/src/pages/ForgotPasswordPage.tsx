import { useState, type ComponentProps } from 'react'
import { Link } from 'react-router'
import { api } from '../services/api'

export default function ForgotPasswordPage() {
  const [message, setMessage] = useState('')

  const submit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) => {
    e.preventDefault()
    setMessage('')
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
      const result = await api('/forgot-password', 'POST', data)
      setMessage(result.message)
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  return (
    <form onSubmit={submit} className="mx-auto mt-12 max-w-sm space-y-4 rounded-2xl bg-white p-8">
      <h1 className="text-2xl font-bold">Forgot password?</h1>
      <input name="email" type="email" placeholder="Your email" aria-label="Your email"
        required className="w-full rounded-lg border border-gray-300 p-3" />
      {message && <p>{message}</p>}
      <button className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white">
        Send reset link
      </button>
      <Link to="/login" className="block text-center text-orange-600">Back to log in</Link>
    </form>
  )
}