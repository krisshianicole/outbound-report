// Reads the outbound calling spreadsheet from Google Sheets (CSV export) and
// returns parsed rows plus computed funnel stats.

const SHEET_CSV_BASE =
  'https://docs.google.com/spreadsheets/d/1M3yNTdBWNpzGY0vsruxl7676TROQnzOE0juMLhHSbSo/export?format=csv&gid=1950647332'

// ── Minimal CSV parser (handles quoted fields with commas inside) ─────────────
function parseCsv(text) {
  const lines  = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n')
  const result = []
  for (const line of lines) {
    if (!line.trim()) continue
    const fields = []
    let cur = '', inQ = false
    for (let i = 0; i < line.length; i++) {
      const ch = line[i]
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') { cur += '"'; i++ }
        else inQ = !inQ
      } else if (ch === ',' && !inQ) {
        fields.push(cur.trim()); cur = ''
      } else {
        cur += ch
      }
    }
    fields.push(cur.trim())
    result.push(fields)
  }
  return result
}

function yn(val) {
  return (val || '').trim().toUpperCase() === 'Y'
}

// Normalise the "20 May" / "21 May" etc. dates to ISO YYYY-MM-DD
// Assumes current year unless the month would be in the future
function parseSheetDate(raw) {
  if (!raw || !raw.trim()) return null
  // Formats seen: "20 May", "May 20", "05/20", "2026-05-20" …
  const cleaned = raw.trim()
  const year    = new Date().getFullYear()

  // Helper: format using LOCAL date parts to avoid UTC off-by-one
  function localIso(d) {
    const y  = d.getFullYear()
    const m  = String(d.getMonth() + 1).padStart(2, '0')
    const dd = String(d.getDate()).padStart(2, '0')
    return `${y}-${m}-${dd}`
  }

  // Try "DD Mon" or "Mon DD"
  const match = cleaned.match(/^(\d{1,2})\s+([A-Za-z]+)$/) ||
                cleaned.match(/^([A-Za-z]+)\s+(\d{1,2})$/)
  if (match) {
    const [, a, b] = match
    const day    = parseInt(a, 10)   || parseInt(b, 10)
    const monStr = isNaN(parseInt(a, 10)) ? a : b
    const d = new Date(`${monStr} ${day} ${year}`)
    if (!isNaN(d)) return localIso(d)
  }

  // Try native parse
  const d = new Date(cleaned)
  if (!isNaN(d)) return localIso(d)

  return cleaned  // return as-is if we can't parse
}

exports.handler = async (event) => {
  const cors = {
    'Access-Control-Allow-Origin': '*',
    'Content-Type': 'application/json',
    'Cache-Control': 'no-store, no-cache, must-revalidate',
    'Pragma': 'no-cache',
  }
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: cors, body: '' }

  try {
    // Follow redirects manually (Google Sheets does a 307)
    // Append timestamp to bust Google's CDN cache
    let csvUrl = `${SHEET_CSV_BASE}&cachebust=${Date.now()}`
    for (let i = 0; i < 3; i++) {
      const res = await fetch(csvUrl, {
        redirect: 'manual',
        signal: AbortSignal.timeout(10000),
      })
      if (res.status === 301 || res.status === 302 || res.status === 307 || res.status === 308) {
        csvUrl = res.headers.get('location') || csvUrl
        continue
      }
      if (!res.ok) throw new Error(`Google Sheets returned ${res.status}`)
      const text = await res.text()

      const rows    = parseCsv(text)
      // Row 6 in the sheet is the header row (index 5 after zero-based parsing).
      // Rows 1-5 are title/summary rows that we skip.
      const HEADER_ROW = 5
      if (rows.length <= HEADER_ROW) throw new Error('Sheet appears empty or header not found')

      const headers = rows[HEADER_ROW].map(h => h.toLowerCase().replace(/\?/g, '').trim())
      // col() returns the 0-based column index; fallback(-1) means not found
      const col = name => headers.indexOf(name)

      const iCompany    = col('company')
      const iFirst      = col('first name')
      const iWebsite    = col('website')
      const iPhone      = col('phone')
      const iTimezone   = col('timezone')
      // Date Called is column F (index 5) — use header lookup, fallback to 5
      const iDateCalled = col('date called') !== -1 ? col('date called') : 5
      const iDialed     = col('dialed')
      const iAnswered   = col('answered')
      const iPitched    = col('pitched')
      const iBooked     = col('booked')
      const iFollowUp   = col('follow up date')
      const iNotes      = col('notes')
      const iList       = col('list name')

      // ── Parse all rows ────────────────────────────────────────────────────
      const contacts = []
      const dailyMap = {}
      const listMap  = {}

      let totalDialed = 0, totalAnswered = 0, totalPitched = 0, totalBooked = 0

      for (let r = HEADER_ROW + 1; r < rows.length; r++) {
        const row = rows[r]
        if (row.every(c => !c)) continue  // skip blank rows

        const company    = row[iCompany]    || ''
        const firstName  = row[iFirst]      || ''
        const website    = row[iWebsite]    || ''
        const phone      = row[iPhone]      || ''
        const timezone   = row[iTimezone]   || ''
        const rawDate    = row[iDateCalled] || ''
        const dialed     = yn(row[iDialed])
        const answered   = yn(row[iAnswered])
        const pitched    = yn(row[iPitched])
        const booked     = yn(row[iBooked])
        const followUp   = row[iFollowUp]   || ''
        const notes      = row[iNotes]      || ''
        const listName   = row[iList]       || 'Unassigned'
        const date       = parseSheetDate(rawDate) || rawDate

        if (!company && !phone) continue

        contacts.push({ company, firstName, website, phone, timezone, date, dialed, answered, pitched, booked, followUp, notes, listName })

        if (dialed)  totalDialed++
        if (answered) totalAnswered++
        if (pitched)  totalPitched++
        if (booked)   totalBooked++

        // Daily aggregation
        if (date) {
          if (!dailyMap[date]) dailyMap[date] = { date, dialed: 0, answered: 0, pitched: 0, booked: 0 }
          if (dialed)   dailyMap[date].dialed++
          if (answered) dailyMap[date].answered++
          if (pitched)  dailyMap[date].pitched++
          if (booked)   dailyMap[date].booked++
        }

        // List aggregation
        if (!listMap[listName]) listMap[listName] = { list: listName, total: 0, dialed: 0, answered: 0, pitched: 0, booked: 0 }
        listMap[listName].total++
        if (dialed)   listMap[listName].dialed++
        if (answered) listMap[listName].answered++
        if (pitched)  listMap[listName].pitched++
        if (booked)   listMap[listName].booked++
      }

      const daily  = Object.values(dailyMap).sort((a, b) => b.date.localeCompare(a.date))
      const lists  = Object.values(listMap).sort((a, b) => b.dialed - a.dialed)

      const pct = (n, d) => d > 0 ? ((n / d) * 100).toFixed(1) : '0.0'

      return {
        statusCode: 200,
        headers: { ...cors, 'Cache-Control': 'no-store, no-cache, must-revalidate', 'Pragma': 'no-cache' },
        body: JSON.stringify({
          stats: {
            total:        contacts.length,
            dialed:       totalDialed,
            answered:     totalAnswered,
            pitched:       totalPitched,
            booked:       totalBooked,
            answerRate:   pct(totalAnswered, totalDialed),
            pitchRate:    pct(totalPitched,  totalAnswered),
            bookRate:     pct(totalBooked,   totalPitched),
            connectRate:  pct(totalAnswered, totalDialed),
          },
          daily,
          lists,
          contacts,
        }),
      }
    }

    throw new Error('Too many redirects fetching Google Sheet')
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Access-Control-Allow-Origin': '*', 'Content-Type': 'application/json' },
      body: JSON.stringify({ error: err.message }),
    }
  }
}
