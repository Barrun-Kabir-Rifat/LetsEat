import { useEffect, useState } from 'react'
import { api } from '../services/api'

type Column = [string, string]
const money = ['sales', 'earnings', 'letseat', 'cash', 'online', 'refunded', 'held',
  'pay_restaurant', 'restaurant_owes', 'amount']

const value = (row: any, key: string) =>
  money.includes(key) ? Number(row[key]).toFixed(2) : String(row[key])

function download(name: string, columns: Column[], rows: any[]) {
  const cell = (text: string) => {
    const safe = /^[=+\-@]/.test(text) && text !== '-' ? `'${text}` : text
    return `"${safe.replace(/"/g, '""')}"`
  }
  const lines = [columns.map((c) => c[1]), ...rows.map((r) => columns.map((c) => value(r, c[0])))]
  const csv = '\uFEFF' + lines.map((line) => line.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  URL.revokeObjectURL(url)
}

function Table({ title, file, columns, rows }: { title: string; file: string; columns: Column[]; rows: any[] }) {
  return (
    <section className="mb-8">
      <div className="mb-2 flex flex-wrap justify-between gap-2">
        <h2 className="text-xl font-bold">{title}</h2>
        <button onClick={() => download(file, columns, rows)} disabled={rows.length === 0}
          className="rounded-lg bg-orange-600 px-4 py-2 text-white disabled:opacity-50">Download CSV</button>
      </div>
      {rows.length === 0 ? <p>Nothing for this period.</p> : (
        <div className="overflow-x-auto rounded-xl bg-white">
          <table className="w-full whitespace-nowrap text-left text-sm">
            <thead><tr>{columns.map((c) => <th key={c[0]} className="p-3">{c[1]}</th>)}</tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-gray-100">
                  {columns.map((c) => <td key={c[0]} className="p-3">{value(r, c[0])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

export default function DailyReport({ owner }: { owner?: boolean }) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Dhaka' })
  const [monthly, setMonthly] = useState(false)
  const [date, setDate] = useState(today)
  const [data, setData] = useState<{ summary: any[]; transactions: any[] }>({ summary: [], transactions: [] })
  const [error, setError] = useState('')

  useEffect(() => {
    setData({ summary: [], transactions: [] })
    if (!date) return
    let cancelled = false
    const base = `${owner ? '/my' : ''}/reports`
    Promise.all([api(`${base}/daily?date=${date}`), api(`${base}/transactions?date=${date}`)])
      .then(([s, t]) => {
        if (!cancelled) { setData({ summary: s.data, transactions: t.data }); setError('') }
      })
      .catch((e) => { if (!cancelled) setError(e.message) })
    return () => { cancelled = true }
  }, [date, owner])

  // best restaurant first
  const key = owner ? 'earnings' : 'letseat'
  const summary = data.summary
    .map((r) => ({ ...r, earnings: r.sales - r.letseat }))
    .sort((a, b) => b[key] - a[key])
  const income = summary.reduce((sum, r) => sum + Number(r[key]), 0)

  const columns: Column[] = [
    ['restaurant', 'Restaurant'], ['orders', 'Orders'], ['delivered', 'Delivered'],
    ['cancelled', 'Cancelled'], ['sales', 'Sales'],
    owner ? ['earnings', 'Your earnings'] : ['letseat', 'LetsEat income'],
    ['cash', 'Cash'], ['online', 'Online'], ['refunded', 'Refunded'], ['held', 'Held'],
    ['pay_restaurant', owner ? 'LetsEat owes you' : 'Pay restaurant'],
    ['restaurant_owes', owner ? 'You owe LetsEat' : 'Restaurant owes'],
  ]

  return (
    <>
          <h1 className="mb-3 hidden text-2xl font-bold print:block">
        LetsEat {monthly ? 'monthly' : 'daily'} report: {date}
      </h1>
      <button onClick={() => window.print()}
        className="mb-4 rounded-lg border border-orange-600 px-4 py-2 text-orange-600">
        Save as PDF
      </button>
      <div className="mb-4 flex flex-wrap gap-3">
        <select value={monthly ? 'month' : 'day'} aria-label="Report period"
          onChange={(e) => {
            const month = e.target.value === 'month'
            setMonthly(month)
            setDate(month ? today.slice(0, 7) : today)
          }}
          className="rounded-lg border border-gray-300 bg-white p-2">
          <option value="day">Daily</option>
          <option value="month">Monthly</option>
        </select>
        <input type={monthly ? 'month' : 'date'} value={date} onChange={(e) => setDate(e.target.value)}
          aria-label="Report date" className="rounded-lg border border-gray-300 bg-white p-2" />
      </div>
      {error && <p className="text-red-600">{error}</p>}
      <div className="mb-6 rounded-xl bg-white p-5">
        <p className="text-gray-500">{owner ? 'Your earnings' : 'LetsEat income'} (delivered orders)</p>
        <p className="text-3xl font-bold text-orange-600">৳{income.toFixed(2)}</p>
        {summary[0]?.[key] > 0 && <p>Top restaurant: {summary[0].restaurant}</p>}
      </div>
      <Table title="Restaurants, best first" file={`letseat-summary-${date}.csv`}
        columns={columns} rows={summary} />
      <Table title="Transactions" file={`letseat-transactions-${date}.csv`}
        columns={[['time', 'Time'], ['id', 'Order'], ['restaurant', 'Restaurant'], ['method', 'Method'],
          ['transaction', 'Transaction ID'], ['amount', 'Amount'], ['status', 'Status']]}
        rows={data.transactions} />
    </>
  )
}