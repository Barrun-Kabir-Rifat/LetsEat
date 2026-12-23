import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import { api } from '../services/api'

export default function VerifyEmailPage() {
  const [params] = useSearchParams()
  const [message, setMessage] = useState('')

  async function verify() {
    try {
      const result = await api('/verify-email', 'POST', { token: params.get('token') })
      setMessage(result.message)
    } catch (err) {
      setMessage((err as Error).message)
    }
  }

  return (
    <div className="mx-auto mt-12 max-w-sm space-y-4 rounded-2xl bg-white p-8 text-center">
      <h1 className="text-2xl font-bold">Verify your email</h1>
      {message ? (
        <>
          <p>{message}</p>
          <Link to="/login" className="text-orange-600">Go to log in</Link>
        </>
      ) : (
        <button onClick={verify} className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white">
          Verify
        </button>
      )}
    </div>
  )
}