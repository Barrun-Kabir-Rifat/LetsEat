export const getToken = () => localStorage.getItem('token')

export async function api<T = any>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getToken()
  const res = await fetch(`/api/v1${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const json = res.status === 204 ? {} : await res.json().catch(() => ({}))
  if (res.status === 401 && path !== '/admin/login') {
    localStorage.removeItem('token')
    location.assign('/login')
  }
  // handlers send "error", the JWT and admin routes send "message"
  if (!res.ok) throw new Error(json.error ?? json.message ?? 'Request failed')
  return json
}