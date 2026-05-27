import { useState, useEffect, useRef } from 'react'

// ── Date Range Picker ─────────────────────────────────────────────────────────
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December']
const DAYS   = ['SU','MO','TU','WE','TH','FR','SA']

function DateRangePicker({ dateFrom, dateTo, onChange }) {
  const [open,      setOpen]      = useState(false)
  const [viewYear,  setViewYear]  = useState(() => {
    const d = dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date()
    return d.getFullYear()
  })
  const [viewMonth, setViewMonth] = useState(() => {
    const d = dateFrom ? new Date(dateFrom + 'T00:00:00') : new Date()
    return d.getMonth()
  })
  const [pending, setPending] = useState({ from: dateFrom || '', to: dateTo || '' })
  const [selecting, setSelecting] = useState('from') // 'from' | 'to'
  const ref = useRef(null)

  // Close on outside click
  useEffect(() => {
    function handler(e) { if (ref.current && !ref.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [])

  // Sync pending when props change
  useEffect(() => { setPending({ from: dateFrom || '', to: dateTo || '' }) }, [dateFrom, dateTo])

  function prevMonth() {
    if (viewMonth === 0) { setViewMonth(11); setViewYear(y => y - 1) }
    else setViewMonth(m => m - 1)
  }
  function nextMonth() {
    if (viewMonth === 11) { setViewMonth(0); setViewYear(y => y + 1) }
    else setViewMonth(m => m + 1)
  }

  function selectDay(dateStr) {
    if (selecting === 'from') {
      setPending({ from: dateStr, to: '' })
      setSelecting('to')
    } else {
      if (dateStr < pending.from) {
        setPending({ from: dateStr, to: pending.from })
      } else {
        setPending(p => ({ ...p, to: dateStr }))
      }
      setSelecting('from')
    }
  }

  function apply() {
    onChange(pending.from, pending.to)
    setOpen(false)
  }
  function clear() {
    setPending({ from: '', to: '' })
    onChange('', '')
    setOpen(false)
  }

  // Build calendar grid
  const firstDay  = new Date(viewYear, viewMonth, 1).getDay()
  const daysInMon = new Date(viewYear, viewMonth + 1, 0).getDate()
  const cells     = []
  for (let i = 0; i < firstDay; i++) cells.push(null)
  for (let d = 1; d <= daysInMon; d++) cells.push(d)

  function cellDate(d) {
    return `${viewYear}-${String(viewMonth + 1).padStart(2,'0')}-${String(d).padStart(2,'0')}`
  }
  function fmtDisplay(iso) {
    if (!iso) return '—'
    const [y, m, d] = iso.split('-')
    return `${MONTHS[parseInt(m,10)-1]} ${parseInt(d,10)} ${y}`
  }

  const label = (dateFrom || dateTo)
    ? `${dateFrom ? fmtDisplay(dateFrom) : '—'}  →  ${dateTo ? fmtDisplay(dateTo) : '—'}`
    : 'Date range'

  return (
    <div ref={ref} className="relative">
      {/* Trigger button */}
      <button onClick={() => setOpen(o => !o)}
        className={`flex items-center gap-2 px-3 py-1.5 text-xs rounded-lg border transition-colors ${
          (dateFrom || dateTo) ? 'bg-blue-50 border-blue-300 text-blue-700 font-medium' : 'bg-gray-50 border-gray-200 text-gray-600 hover:bg-gray-100'
        }`}
      >
        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
        </svg>
        {label}
        <svg className="w-3 h-3 shrink-0 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7"/>
        </svg>
      </button>

      {/* Dropdown calendar */}
      {open && (
        <div className="absolute right-0 top-full mt-1.5 z-50 bg-white rounded-2xl shadow-2xl border border-gray-100 w-72 p-5 select-none">
          {/* Month nav */}
          <div className="flex items-center justify-between mb-4">
            <span className="font-bold text-gray-800 text-base">{MONTHS[viewMonth]} {viewYear}</span>
            <div className="flex gap-1">
              <button onClick={prevMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7"/></svg>
              </button>
              <button onClick={nextMonth} className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-500 transition-colors">
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7"/></svg>
              </button>
            </div>
          </div>

          {/* Day headers */}
          <div className="grid grid-cols-7 mb-1">
            {DAYS.map(d => (
              <div key={d} className="text-center text-xs font-semibold text-gray-400 py-1">{d}</div>
            ))}
          </div>

          {/* Day cells */}
          <div className="grid grid-cols-7 gap-y-0.5">
            {cells.map((d, i) => {
              if (!d) return <div key={i} />
              const iso   = cellDate(d)
              const isFrom = iso === pending.from
              const isTo   = iso === pending.to
              const inRange = pending.from && pending.to && iso > pending.from && iso < pending.to
              const isToday = iso === new Date().toISOString().slice(0,10)
              return (
                <button key={i} onClick={() => selectDay(iso)}
                  className={`relative h-9 w-full text-sm font-medium rounded-full transition-colors
                    ${isFrom || isTo ? 'bg-blue-600 text-white' : ''}
                    ${inRange ? 'bg-blue-100 text-blue-700 rounded-none' : ''}
                    ${!isFrom && !isTo && !inRange ? 'text-gray-700 hover:bg-gray-100' : ''}
                    ${isToday && !isFrom && !isTo ? 'font-bold' : ''}
                  `}
                >
                  {d}
                </button>
              )
            })}
          </div>

          {/* Selected range display */}
          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-center gap-2 text-sm font-semibold text-gray-700">
            <span>{pending.from ? fmtDisplay(pending.from) : <span className="text-gray-300">Start date</span>}</span>
            <span className="text-gray-400 font-normal">to</span>
            <span>{pending.to ? fmtDisplay(pending.to) : <span className="text-gray-300">End date</span>}</span>
          </div>

          {/* Actions */}
          <div className="mt-3 flex gap-2">
            <button onClick={clear}
              className="flex-1 py-2 text-sm font-semibold text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-xl transition-colors">
              Clear
            </button>
            <button onClick={apply}
              className="flex-1 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-xl transition-colors">
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function StatCard({ label, value, sub, color }) {
  const colors = {
    blue:   'bg-blue-50   border-blue-200   text-blue-700',
    green:  'bg-green-50  border-green-200  text-green-700',
    purple: 'bg-purple-50 border-purple-200 text-purple-700',
    teal:   'bg-teal-50   border-teal-200   text-teal-700',
    orange: 'bg-orange-50 border-orange-200 text-orange-700',
  }
  return (
    <div className={`rounded-xl border-2 p-5 ${colors[color] || colors.blue}`}>
      <p className="text-xs font-semibold uppercase tracking-widest opacity-60">{label}</p>
      <p className="mt-2 text-4xl font-bold">{value ?? '—'}</p>
      {sub && <p className="mt-1 text-sm opacity-60">{sub}</p>}
    </div>
  )
}

function YNBadge({ val }) {
  if (val === true)  return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-700 border border-green-200">Y</span>
  if (val === false) return <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-400 border border-gray-200">N</span>
  return <span className="text-gray-300 text-xs">—</span>
}

const FILTERS = [
  { id: 'all',      label: 'All' },
  { id: 'booked',   label: '✅ Booked' },
  { id: 'pitched',  label: '💬 Pitched' },
  { id: 'answered', label: '📞 Answered' },
  { id: 'noanswer', label: '❌ No Answer' },
  { id: 'followup', label: '🗓 Follow Up' },
]

export default function OutboundReport() {
  const [data,    setData]    = useState(null)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [filter,    setFilter]    = useState('all')
  const [search,    setSearch]    = useState('')
  const [searchInput, setSearchInput] = useState('')
  const [dateFrom,  setDateFrom]  = useState('')
  const [dateTo,    setDateTo]    = useState('')

  useEffect(() => { loadData() }, []) // auto-load on mount

  async function loadData() {
    setLoading(true)
    setError('')
    try {
      const res  = await fetch(`/.netlify/functions/outbound?t=${Date.now()}`, {
        cache: 'no-store',
      })
      const json = await res.json()
      if (!res.ok) throw new Error(json.error || 'Failed to load outbound data')
      setData(json)
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  // Search debounce
  useEffect(() => {
    const t = setTimeout(() => setSearch(searchInput), 300)
    return () => clearTimeout(t)
  }, [searchInput])

  const filtered = (data?.contacts || []).filter(c => {
    // Filter tab
    if (filter === 'booked'   && !c.booked)                  return false
    if (filter === 'pitched'  && !c.pitched)                 return false
    if (filter === 'answered' && !c.answered)                return false
    if (filter === 'noanswer' && (c.answered || !c.dialed))  return false
    if (filter === 'followup' && !c.followUp)                return false

    // Date range
    if (dateFrom && c.date && c.date < dateFrom) return false
    if (dateTo   && c.date && c.date > dateTo)   return false

    // Search
    if (search) {
      const q = search.toLowerCase()
      return (
        c.company?.toLowerCase().includes(q) ||
        c.firstName?.toLowerCase().includes(q) ||
        c.phone?.toLowerCase().includes(q) ||
        c.listName?.toLowerCase().includes(q) ||
        c.notes?.toLowerCase().includes(q)
      )
    }
    return true
  })

  return (
    <div className="space-y-6">

      {/* Header row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-gray-800">Outbound Report</h1>
          <p className="text-sm text-gray-400 mt-0.5">Live from Google Sheets · outbound calling tracker</p>
        </div>
        <button onClick={loadData} disabled={loading}
          className="px-4 py-2 bg-ccm-primary hover:bg-ccm-primary-hover text-white text-sm font-semibold rounded-lg disabled:opacity-40 transition-colors shadow-[0_0_16px_rgba(32,92,255,0.3)]"
        >
          {loading
            ? <span className="flex items-center gap-2">
                <svg className="animate-spin w-3.5 h-3.5" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                </svg>
                Loading…
              </span>
            : '↻ Refresh'}
        </button>
      </div>

      {error && <div className="rounded-xl border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-600">{error}</div>}

      {loading && !data && (
        <div className="rounded-xl border border-gray-200 bg-white p-12 text-center text-gray-400">Loading outbound data…</div>
      )}

      {data && <>

        {/* ── Stat cards ── */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-4">
          <StatCard label="Total Contacts" value={data.stats.total}                                                    color="blue"   />
          <StatCard label="Dialed"         value={data.stats.dialed}                                                   color="blue"   />
          <StatCard label="Answered"       value={data.stats.answered}   sub={`${data.stats.answerRate}% connect rate`} color="teal"   />
          <StatCard label="Booked"         value={data.stats.booked}     sub={`${data.stats.bookRate}% of pitched`}     color="green"  />
        </div>

        {/* ── Funnel bar ── */}
        <div className="rounded-xl border border-gray-200 bg-white p-5">
          <h2 className="font-semibold text-gray-800 mb-4">Call Funnel</h2>
          <div className="space-y-3">
            {[
              { label: 'Dialed',   value: data.stats.dialed,   total: data.stats.total,   color: 'bg-blue-500' },
              { label: 'Answered', value: data.stats.answered, total: data.stats.dialed,  color: 'bg-teal-500' },
              { label: 'Pitched',  value: data.stats.pitched,  total: data.stats.answered, color: 'bg-purple-500' },
              { label: 'Booked',   value: data.stats.booked,   total: data.stats.pitched,  color: 'bg-green-500' },
            ].map(row => {
              const pct = row.total > 0 ? (row.value / row.total) * 100 : 0
              return (
                <div key={row.label} className="flex items-center gap-3">
                  <span className="text-sm text-gray-500 w-20 shrink-0">{row.label}</span>
                  <div className="flex-1 bg-gray-100 rounded-full h-5 overflow-hidden">
                    <div className={`${row.color} h-full rounded-full transition-all`} style={{ width: `${Math.max(pct, 0.5)}%` }} />
                  </div>
                  <span className="text-sm font-semibold text-gray-700 w-10 text-right">{row.value}</span>
                  <span className="text-xs text-gray-400 w-14 text-right">{pct.toFixed(1)}%</span>
                </div>
              )
            })}
          </div>
        </div>

        {/* ── Daily Breakdown + List Breakdown side by side ── */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">

          {/* Daily */}
          <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800">Daily Breakdown</h2>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-400 uppercase text-xs tracking-wide">
                <tr>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-3 py-3 text-right">Dialed</th>
                  <th className="px-3 py-3 text-right">Answered</th>
                  <th className="px-3 py-3 text-right">Pitched</th>
                  <th className="px-3 py-3 text-right">Booked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.daily.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">No daily data.</td></tr>
                )}
                {data.daily.map(row => (
                  <tr key={row.date} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-700">{row.date}</td>
                    <td className="px-3 py-3 text-right text-gray-600">{row.dialed}</td>
                    <td className="px-3 py-3 text-right text-teal-600 font-medium">{row.answered}</td>
                    <td className="px-3 py-3 text-right text-purple-600 font-medium">{row.pitched}</td>
                    <td className="px-3 py-3 text-right text-green-600 font-medium">{row.booked}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* By List */}
          <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-100">
              <h2 className="font-semibold text-gray-800">By List</h2>
            </div>
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-400 uppercase text-xs tracking-wide">
                <tr>
                  <th className="px-4 py-3 text-left">List</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3 text-right">Dialed</th>
                  <th className="px-3 py-3 text-right">Answered</th>
                  <th className="px-3 py-3 text-right">Booked</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {data.lists.length === 0 && (
                  <tr><td colSpan={5} className="px-4 py-6 text-center text-gray-400">No list data.</td></tr>
                )}
                {data.lists.map((l, i) => (
                  <tr key={i} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3 font-medium text-gray-700 max-w-[160px] truncate">{l.list || '—'}</td>
                    <td className="px-3 py-3 text-right text-gray-500">{l.total}</td>
                    <td className="px-3 py-3 text-right text-gray-600">{l.dialed}</td>
                    <td className="px-3 py-3 text-right text-teal-600 font-medium">{l.answered}</td>
                    <td className="px-3 py-3 text-right text-green-600 font-medium">{l.booked}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* ── Contact List ── */}
        <div className="rounded-xl border border-gray-200 bg-white overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3 flex-wrap">
              <h2 className="font-semibold text-gray-800">
                Contacts
                <span className="ml-2 text-sm font-normal text-gray-400">{filtered.length} of {data.contacts.length}</span>
              </h2>
              {/* Filter tabs */}
              <div className="flex gap-1 flex-wrap">
                {FILTERS.map(f => (
                  <button key={f.id} onClick={() => setFilter(f.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-lg transition-colors ${
                      filter === f.id ? 'bg-blue-600 text-white' : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                    }`}
                  >{f.label}</button>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <DateRangePicker
                dateFrom={dateFrom}
                dateTo={dateTo}
                onChange={(from, to) => { setDateFrom(from); setDateTo(to) }}
              />
              <input type="text" placeholder="Search company, name, notes…"
                value={searchInput} onChange={e => setSearchInput(e.target.value)}
                className="bg-gray-50 border border-gray-200 text-gray-800 placeholder-gray-400 rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:border-blue-300 w-56"
              />
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 text-gray-400 uppercase text-xs tracking-wide">
                <tr>
                  <th className="px-5 py-3 text-left">Company / Contact</th>
                  <th className="px-4 py-3 text-left">Phone</th>
                  <th className="px-4 py-3 text-left">Date</th>
                  <th className="px-3 py-3 text-center">Dialed</th>
                  <th className="px-3 py-3 text-center">Answered</th>
                  <th className="px-3 py-3 text-center">Pitched</th>
                  <th className="px-3 py-3 text-center">Booked</th>
                  <th className="px-4 py-3 text-left">List</th>
                  <th className="px-4 py-3 text-left">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {filtered.length === 0 && (
                  <tr><td colSpan={9} className="px-5 py-8 text-center text-gray-400">No contacts match this filter.</td></tr>
                )}
                {filtered.map((c, i) => (
                  <tr key={i} className={`hover:bg-gray-50 transition-colors ${c.booked ? 'bg-green-50/40' : ''}`}>
                    <td className="px-5 py-3">
                      <p className="font-medium text-gray-800 truncate max-w-[200px]">{c.company || '—'}</p>
                      {c.firstName && <p className="text-xs text-gray-400">{c.firstName}</p>}
                    </td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{c.phone || '—'}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs whitespace-nowrap">{c.date || '—'}</td>
                    <td className="px-3 py-3 text-center"><YNBadge val={c.dialed} /></td>
                    <td className="px-3 py-3 text-center"><YNBadge val={c.answered} /></td>
                    <td className="px-3 py-3 text-center"><YNBadge val={c.pitched} /></td>
                    <td className="px-3 py-3 text-center"><YNBadge val={c.booked} /></td>
                    <td className="px-4 py-3 text-gray-400 text-xs max-w-[120px] truncate">{c.listName || '—'}</td>
                    <td className="px-4 py-3 text-gray-500 text-xs max-w-[200px] truncate" title={c.notes}>{c.notes || ''}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </>}
    </div>
  )
}
