import { useState, type ComponentProps } from 'react'
import { useNavigate } from 'react-router'
import { api } from '../services/api'
import { Link} from 'react-router'
export default function LoginPage() {
  const navigate = useNavigate()
  const [signUp, setSignUp] = useState(false)
  const [error, setError] = useState('')

   const submit: NonNullable<ComponentProps<'form'>['onSubmit']> = async (e) =>  {
    e.preventDefault()
    setError('')
    try {
      const data = Object.fromEntries(new FormData(e.currentTarget))
           if (signUp) {
        await api('/register', 'POST', data)
        setSignUp(false)
        setError('Account created. Check your email to verify it, then log in.')
        return
      }
      // this login route works for customers and admins
      const { token } = await api('/admin/login', 'POST', data)
      localStorage.setItem('token', token)
      navigate('/')
    } catch (err) {
      setError((err as Error).message)
    }
  }

  const input = 'w-full rounded-lg border border-gray-300 p-3'
  return (
    <form onSubmit={submit} className="mx-auto mt-12 max-w-sm space-y-4 rounded-2xl bg-white p-8">
      <h1 className="text-2xl font-bold">{signUp ? 'Create account' : 'Log in'}</h1>
                  <input name="username" aria-label={signUp ? 'Username' : 'Username or email'}
        placeholder={signUp ? 'Username' : 'Username or email'} required className={input} />
      {signUp && (
        <input name="email" type="email" aria-label="Email" placeholder="Email" required autoComplete="off" className={input} />
      )}
      <input name="password" type="password" aria-label="Password" placeholder="Password"
        required minLength={signUp ? 8 : undefined} autoComplete="off" className={input} />
                    {signUp && (
        <label className="flex items-center gap-2">
          <input type="checkbox" name="owner" /> I own a restaurant
        </label>
      )}
              {!signUp && (
        <Link to="/forgot-password" className="block text-right text-sm text-orange-600">
          Forgot password?
        </Link>
      )}
      {error && <p className="text-red-600">{error}</p>}
      <button className="w-full rounded-lg bg-orange-600 p-3 font-semibold text-white">
        {signUp ? 'Sign up' : 'Log in'}
      </button>
      <button type="button" className="w-full text-orange-600"
        onClick={() => { setSignUp(!signUp); setError('') }}>
        {signUp ? 'I already have an account' : 'Create a new account'}
      </button>
    </form>
  )
}