import type { Lead, LeadStage, ImportRow } from '@/types/leads.types'
import { localYMD } from '@/lib/utils'

// ─── Pipeline stages (board columns, left → right) ────────────────────────
export const STAGES: { key: LeadStage; label: string; hint: string; dot: string; head: string; ring: string }[] = [
  { key: 'NEW',         label: 'New',         hint: 'Just came in',          dot: 'bg-sky-500',     head: 'bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-300',             ring: 'ring-sky-400' },
  { key: 'CONTACTED',   label: 'Contacted',   hint: 'Spoke once',            dot: 'bg-indigo-500',  head: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300', ring: 'ring-indigo-400' },
  { key: 'FOLLOW_UP',   label: 'Follow-up',   hint: 'Call again',            dot: 'bg-amber-500',   head: 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',     ring: 'ring-amber-400' },
  { key: 'TEST_BOOKED', label: 'Test Booked', hint: 'Hearing test / visit',  dot: 'bg-violet-500',  head: 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300', ring: 'ring-violet-400' },
  { key: 'TRIAL',       label: 'Trial',       hint: 'Hearing aid trial',     dot: 'bg-fuchsia-500', head: 'bg-fuchsia-50 text-fuchsia-700 dark:bg-fuchsia-950/40 dark:text-fuchsia-300', ring: 'ring-fuchsia-400' },
  { key: 'CONVERTED',   label: 'Converted',   hint: 'Purchased / started',   dot: 'bg-emerald-500', head: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300', ring: 'ring-emerald-400' },
  { key: 'LOST',        label: 'Lost',        hint: 'Not interested',        dot: 'bg-rose-500',    head: 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',         ring: 'ring-rose-400' },
]
export const stageOf = (k?: string | null) => STAGES.find(s => s.key === k) ?? STAGES[0]

export const SOURCES = [
  'Walk-in', 'Phone Call', 'WhatsApp', 'Instagram', 'Facebook', 'Google', 'Website',
  'Doctor Referral', 'Patient Referral', 'Camp', 'JustDial', 'Other',
]

export const INTERESTS = [
  'Hearing Test', 'Hearing Aid', 'Hearing Aid Repair', 'Battery / Accessories',
  'Speech Therapy', 'Tinnitus', 'Ear Check-up', 'Other',
]

export const LOST_REASONS = ['Price too high', 'Bought elsewhere', 'Not interested', 'Not reachable', 'Will decide later', 'Other']

// ─── Small helpers ────────────────────────────────────────────────────────
export const fmtDate = (v?: string | null) => {
  if (!v) return ''
  const d = new Date(v)
  return isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}
export const fmtDateTime = (v?: string | null) => {
  if (!v) return ''
  const d = new Date(v)
  return d.toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })
}
// followUpDate is stored as a date-only value (UTC midnight)
export const ymdOf = (v?: string | null) => (v ? String(v).slice(0, 10) : '')

export const followUpState = (lead: Pick<Lead, 'followUpDate' | 'stage'>): 'overdue' | 'today' | 'upcoming' | null => {
  if (!lead.followUpDate || lead.stage === 'CONVERTED' || lead.stage === 'LOST') return null
  const f = ymdOf(lead.followUpDate), t = localYMD()
  return f < t ? 'overdue' : f === t ? 'today' : 'upcoming'
}

export const waLink = (mobile: string, name?: string) => {
  const n = mobile.replace(/\D/g, '')
  const to = n.length === 10 ? '91' + n : n
  const text = encodeURIComponent(`Hello ${name ?? ''}, this is Limra Speech & Hearing Clinic.`)
  return `https://wa.me/${to}?text=${text}`
}

// ─── Excel: column mapping (template + import + export) ───────────────────
export const EXCEL_COLUMNS: { key: keyof ImportRow; header: string; aliases: string[]; example: string }[] = [
  { key: 'name',         header: 'Name',           aliases: ['name', 'patient name', 'customer name', 'full name', 'lead name'], example: 'Ramesh Kumar' },
  { key: 'mobile',       header: 'Mobile',         aliases: ['mobile', 'mobile no', 'mobile number', 'phone', 'phone no', 'contact', 'contact no', 'number'], example: '9876543210' },
  { key: 'altMobile',    header: 'Alt Mobile',     aliases: ['alt mobile', 'alternate mobile', 'alternate number', 'mobile 2', 'phone 2'], example: '' },
  { key: 'gender',       header: 'Gender',         aliases: ['gender', 'sex'], example: 'Male' },
  { key: 'age',          header: 'Age',            aliases: ['age'], example: '62' },
  { key: 'city',         header: 'City',           aliases: ['city', 'area', 'location', 'town'], example: 'Delhi' },
  { key: 'address',      header: 'Address',        aliases: ['address', 'full address'], example: '' },
  { key: 'source',       header: 'Source',         aliases: ['source', 'lead source', 'from'], example: 'Walk-in' },
  { key: 'interest',     header: 'Interested In',  aliases: ['interested in', 'interest', 'requirement', 'service', 'enquiry for'], example: 'Hearing Aid' },
  { key: 'referredBy',   header: 'Referred By',    aliases: ['referred by', 'reference', 'referral', 'doctor', 'refer by'], example: '' },
  { key: 'budget',       header: 'Budget',         aliases: ['budget', 'amount', 'expected amount'], example: '30000' },
  { key: 'stage',        header: 'Stage',          aliases: ['stage', 'status', 'pipeline'], example: 'New' },
  { key: 'followUpDate', header: 'Follow-up Date', aliases: ['follow-up date', 'follow up date', 'followup date', 'next follow up', 'follow up'], example: '' },
  { key: 'assignedTo',   header: 'Assigned To',    aliases: ['assigned to', 'staff', 'assigned', 'owner'], example: '' },
  { key: 'notes',        header: 'Notes',          aliases: ['notes', 'note', 'remarks', 'remark', 'comment', 'comments'], example: 'Right ear problem' },
]

const norm = (s: unknown) => String(s ?? '').trim().toLowerCase().replace(/[_.]+/g, ' ').replace(/\s+/g, ' ')

// Excel date cell / "25-12-2026" / "25/12/2026" / "2026-12-25" → "2026-12-25"
const toYMD = (v: unknown): string => {
  if (v instanceof Date && !isNaN(v.getTime())) return localYMD(v)
  const s = String(v ?? '').trim()
  if (!s) return ''
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/)
  if (m) return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`
  m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/)
  if (m) {
    const y = m[3].length === 2 ? '20' + m[3] : m[3]
    return `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`
  }
  const d = new Date(s)
  return isNaN(d.getTime()) ? '' : localYMD(d)
}

export async function readLeadsFile(file: File): Promise<{ rows: ImportRow[]; unknownHeaders: string[] }> {
  const XLSX = await import('xlsx')
  const wb = XLSX.read(await file.arrayBuffer(), { type: 'array', cellDates: true })
  const ws = wb.Sheets[wb.SheetNames[0]]
  const raw = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws, { defval: '', raw: true })
  const headers = raw.length ? Object.keys(raw[0]) : []
  const map = new Map<string, keyof ImportRow>()
  const unknownHeaders: string[] = []
  headers.forEach(h => {
    const col = EXCEL_COLUMNS.find(c => c.aliases.includes(norm(h)))
    if (col && ![...map.values()].includes(col.key)) map.set(h, col.key)
    else if (!col) unknownHeaders.push(h)
  })
  const rows: ImportRow[] = []
  raw.forEach((r, i) => {
    const row: ImportRow = { __row: i + 2 }
    map.forEach((key, h) => {
      const v = r[h]
      if (key === 'followUpDate') row.followUpDate = toYMD(v)
      else if (v instanceof Date) (row as unknown as Record<string, string>)[key] = localYMD(v)
      else (row as unknown as Record<string, string>)[key] = String(v ?? '').trim()
    })
    // skip fully empty lines
    if (Object.entries(row).some(([k, v]) => k !== '__row' && v)) rows.push(row)
  })
  return { rows, unknownHeaders }
}

export async function downloadTemplate() {
  const XLSX = await import('xlsx')
  const ws = XLSX.utils.aoa_to_sheet([
    EXCEL_COLUMNS.map(c => c.header),
    EXCEL_COLUMNS.map(c => c.example),
  ])
  ws['!cols'] = EXCEL_COLUMNS.map(c => ({ wch: Math.max(12, c.header.length + 4) }))
  const longest = Math.max(STAGES.length, SOURCES.length, INTERESTS.length)
  const opts = XLSX.utils.aoa_to_sheet([
    ['Stage', 'Source', 'Interested In', 'Gender'],
    ...Array.from({ length: longest }, (_, i) => [STAGES[i]?.label ?? '', SOURCES[i] ?? '', INTERESTS[i] ?? '', ['Male', 'Female', 'Other'][i] ?? '']),
  ])
  opts['!cols'] = [{ wch: 14 }, { wch: 18 }, { wch: 22 }, { wch: 10 }]
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Leads')
  XLSX.utils.book_append_sheet(wb, opts, 'Options')
  XLSX.writeFile(wb, 'Limra-Leads-Template.xlsx')
}

export async function exportLeads(leads: Lead[], fileName = `Limra-Leads-${localYMD()}.xlsx`) {
  const XLSX = await import('xlsx')
  const data = leads.map((l, i) => ({
    'S.No': i + 1,
    'Name': l.name,
    'Mobile': l.mobile,
    'Alt Mobile': l.altMobile ?? '',
    'Gender': l.gender ?? '',
    'Age': l.age ?? '',
    'City': l.city ?? '',
    'Address': l.address ?? '',
    'Source': l.source ?? '',
    'Interested In': l.interest ?? '',
    'Referred By': l.referredBy ?? '',
    'Budget': l.budget ?? '',
    'Stage': stageOf(l.stage).label,
    'Lost Reason': l.lostReason ?? '',
    'Follow-up Date': ymdOf(l.followUpDate),
    'Assigned To': l.assignedTo?.name ?? '',
    'Branch': l.branch?.name ?? '',
    'Notes': l.notes ?? '',
    'Added On': l.createdAt ? localYMD(new Date(l.createdAt)) : '',
    'Added By': l.createdBy?.name ?? '',
    'Converted On': l.convertedAt ? localYMD(new Date(l.convertedAt)) : '',
  }))
  const ws = XLSX.utils.json_to_sheet(data)
  ws['!cols'] = Object.keys(data[0] ?? { a: 1 }).map(k => ({ wch: Math.max(10, k.length + 4) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Leads')
  XLSX.writeFile(wb, fileName)
}
