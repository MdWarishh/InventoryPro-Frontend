'use client'

import { useEffect, useRef, useState, type ReactNode } from 'react'
import { cn } from '@/lib/utils'
import type { Attendance, PackageState, PayModel } from '@/types/therapy.types'

export const inputCls =
  'w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500 disabled:bg-zinc-100 disabled:text-zinc-500 dark:disabled:bg-zinc-800'
export const labelCls = 'block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1'
export const btn = {
  primary: 'h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors',
  outline: 'h-9 px-3 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors',
  green: 'h-9 px-3 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-60 transition-colors',
  danger: 'h-9 px-3 rounded-lg text-sm font-medium border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center gap-1.5 disabled:opacity-60',
}
export const card = 'rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900'
export const th = 'px-3 py-2.5 text-left text-[11px] font-semibold uppercase tracking-wide text-zinc-500'
export const td = 'px-3 py-2.5 text-sm text-zinc-700 dark:text-zinc-300'

// ── Formatting ───────────────────────────────────────────────────────────────
/** 15012120 → "₹1,50,121.20" (paise in). */
export function inr(paise: number | null | undefined, opts: { decimals?: boolean | 'auto' } = {}) {
  const p = paise ?? 0
  const neg = p < 0
  const abs = Math.abs(p)
  const d = opts.decimals === 'auto' ? abs % 100 !== 0 : opts.decimals !== false
  const rupees = Math.floor(abs / 100)
  const s = new Intl.NumberFormat('en-IN').format(rupees) + (d ? '.' + String(abs % 100).padStart(2, '0') : '')
  return `${neg ? '−' : ''}₹${s}`
}
export const rupeesInput = (paise: number | null | undefined) => (paise == null ? '' : (paise / 100).toString())
export const pct = (bp: number | null | undefined) => (bp == null ? '—' : `${bp % 100 === 0 ? bp / 100 : (bp / 100).toFixed(2)}%`)
export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'
export const fmtShort = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' }) : '—'
export const monthLabel = (m: string, long = true) =>
  new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: long ? 'long' : 'short', year: 'numeric', timeZone: 'UTC' })
export const monthShort = (m: string) => new Date(`${m}-01T00:00:00Z`).toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' })
export const todayIST = () => new Date(Date.now() + 19800000).toISOString().slice(0, 10)
export const thisMonth = () => todayIST().slice(0, 7)
export function fmtTime(t?: string | null, format: '12h' | '24h' = '24h') {
  if (!t) return ''
  if (format === '24h') return t
  const [h, m] = t.split(':').map(Number)
  return `${((h + 11) % 12) + 1}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
export function ageOf(dob?: string | null) {
  if (!dob) return null
  const b = new Date(dob), n = new Date()
  let y = n.getUTCFullYear() - b.getUTCFullYear()
  if (n.getUTCMonth() < b.getUTCMonth() || (n.getUTCMonth() === b.getUTCMonth() && n.getUTCDate() < b.getUTCDate())) y--
  return y
}
export const initials = (name: string) => name.replace(/^(dr\.?|mr\.?|mrs\.?|ms\.?)\s+/i, '').split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('')
export function monthOptions(count = 24) {
  const out: string[] = []
  const [y, m] = thisMonth().split('-').map(Number)
  for (let i = -1; i < count; i++) {
    const d = new Date(Date.UTC(y, m - 1 - i, 1))
    out.push(d.toISOString().slice(0, 7))
  }
  return out
}

// ── Meta ─────────────────────────────────────────────────────────────────────
export const ATTENDANCE_META: Record<Attendance, { label: string; cls: string }> = {
  PRESENT:             { label: 'Present',               cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  MAKEUP:              { label: 'Make-up',               cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' },
  ABSENT_NOT_INFORMED: { label: 'Absent · not informed', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' },
  ABSENT_INFORMED:     { label: 'Absent · informed',     cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300' },
  CANCELLED_BY_CLINIC: { label: 'Cancelled by clinic',   cls: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300' },
  RESCHEDULED:         { label: 'Rescheduled',           cls: 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' },
}
export const ATTENDANCES = Object.keys(ATTENDANCE_META) as Attendance[]
export const MODEL_LABEL: Record<PayModel, string> = { PERCENTAGE: 'Percentage', FIXED: 'Fixed monthly', HYBRID: 'Hybrid', PER_SESSION_FLAT: 'Per-session flat' }
export const GOAL_META = {
  NOT_STARTED: { label: 'Not started', cls: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300' },
  IN_PROGRESS: { label: 'In progress', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' },
  ACHIEVED:    { label: 'Achieved',    cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  DROPPED:     { label: 'Dropped',     cls: 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400' },
} as const
export const WEEKDAYS = ['', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
export const CHILD_STATUS = { ACTIVE: 'Active', ON_HOLD: 'On hold', DISCHARGED: 'Discharged' } as const

export function modelText(l: { model?: PayModel | null; shareBp?: number | null; fixedMonthlyPaise?: number | null }) {
  if (!l.model) return 'No pay terms'
  if (l.model === 'PERCENTAGE') return `${pct(l.shareBp)} of fee`
  if (l.model === 'FIXED') return 'Fixed monthly'
  if (l.model === 'HYBRID') return 'Hybrid'
  return 'Per session'
}

// ── Small components ─────────────────────────────────────────────────────────
export function Pill({ children, cls, className }: { children: ReactNode; cls?: string; className?: string }) {
  return <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold whitespace-nowrap', cls ?? 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300', className)}>{children}</span>
}

export function PackagePill({ p, threshold = 3 }: { p?: { left: number; total: number; state: PackageState } | null; threshold?: number }) {
  if (!p) return <span className="text-xs text-zinc-400">No package</span>
  if (p.state === 'FINISHED') return <Pill cls="bg-rose-600 text-white">● Finished · 0 left</Pill>
  if (p.left <= threshold) return <Pill cls="bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300">● {p.left} of {p.total} left</Pill>
  return <span className="text-sm text-zinc-700 dark:text-zinc-300">{p.left} of {p.total}</span>
}

export function Kpi({ label, value, sub, tone, onClick, highlight, danger, children }: {
  label: string; value: ReactNode; sub?: ReactNode; tone?: string; onClick?: () => void; highlight?: boolean; danger?: boolean; children?: ReactNode
}) {
  const Tag = onClick ? 'button' : 'div'
  return (
    <Tag onClick={onClick} className={cn(
      'text-left rounded-2xl border p-4 transition-shadow',
      highlight ? 'bg-violet-600 border-violet-600 text-white' : danger ? 'bg-rose-50 border-rose-200 dark:bg-rose-950/30 dark:border-rose-900' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800',
      onClick && 'hover:shadow-md cursor-pointer',
    )}>
      <p className={cn('text-xs font-medium', highlight ? 'text-violet-100' : danger ? 'text-rose-700 dark:text-rose-300' : 'text-zinc-500')}>{label}</p>
      <p className={cn('mt-1 text-2xl font-bold tabular-nums', highlight ? 'text-white' : tone ?? 'text-zinc-900 dark:text-zinc-50')}>{value}</p>
      {sub && <p className={cn('mt-0.5 text-xs', highlight ? 'text-violet-100' : 'text-zinc-500')}>{sub}</p>}
      {children}
    </Tag>
  )
}

export function Progress({ used, total, danger }: { used: number; total: number; danger?: boolean }) {
  const w = total ? Math.min(100, (used / total) * 100) : 0
  return (
    <div className="h-2 w-full rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden" role="progressbar" aria-valuenow={used} aria-valuemax={total}>
      <div className={cn('h-full rounded-full transition-all duration-300', danger ? 'bg-rose-500' : 'bg-violet-500')} style={{ width: `${w}%` }} />
    </div>
  )
}

/** Simple bar chart; the last (or chosen) bar is highlighted. */
export function Bars({ data, highlight, height = 140, showValues = true }: { data: { label: string; value: number; muted?: boolean }[]; highlight?: number; height?: number; showValues?: boolean }) {
  const max = Math.max(1, ...data.map(d => d.value))
  const hi = highlight ?? data.length - 1
  return (
    <div className="flex items-end gap-1.5" style={{ height }}>
      {data.map((d, i) => (
        <div key={i} className="flex-1 min-w-0 flex flex-col items-center justify-end h-full gap-1">
          {showValues && <span className="text-[10px] font-semibold text-zinc-600 dark:text-zinc-400 tabular-nums">{d.value || ''}</span>}
          <div className={cn('w-full rounded-t-md transition-all duration-300', d.muted ? 'bg-zinc-100 dark:bg-zinc-800' : i === hi ? 'bg-violet-600' : 'bg-violet-200 dark:bg-violet-900/60')}
            style={{ height: `${Math.max(d.value ? 4 : 2, (d.value / max) * (height - 34))}px` }} title={`${d.label}: ${d.value}`} />
          <span className="text-[10px] text-zinc-500 truncate w-full text-center">{d.label}</span>
        </div>
      ))}
    </div>
  )
}

/** Month / Year switch + month picker. The last choice is remembered per page. */
export function usePeriod(key: string) {
  const [month, setMonth] = useState(thisMonth())
  const [period, setPeriod] = useState<'month' | 'year'>('month')
  useEffect(() => {
    try {
      const s = JSON.parse(localStorage.getItem(`therapy-period-${key}`) || 'null')
      if (s?.month) setMonth(s.month)
      if (s?.period) setPeriod(s.period)
    } catch { /* ignore */ }
  }, [key])
  useEffect(() => { localStorage.setItem(`therapy-period-${key}`, JSON.stringify({ month, period })) }, [key, month, period])
  return { month, setMonth, period, setPeriod }
}

export function PeriodPicker({ month, setMonth, period, setPeriod, showYear = true }: { month: string; setMonth: (m: string) => void; period?: 'month' | 'year'; setPeriod?: (p: 'month' | 'year') => void; showYear?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {showYear && setPeriod && (
        <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 p-0.5 bg-white dark:bg-zinc-900">
          {(['month', 'year'] as const).map(p => (
            <button key={p} onClick={() => setPeriod(p)} className={cn('h-8 px-3 rounded-md text-sm font-medium capitalize', period === p ? 'bg-violet-600 text-white' : 'text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800')}>{p}</button>
          ))}
        </div>
      )}
      <select aria-label="Month" className={cn(inputCls, 'w-44')} value={month} onChange={e => setMonth(e.target.value)}>
        {monthOptions().map(m => <option key={m} value={m}>{period === 'year' ? m.slice(0, 4) + ` (to ${monthShort(m)})` : monthLabel(m)}</option>)}
      </select>
    </div>
  )
}

export function PageTitle({ crumb, title, children }: { crumb?: ReactNode; title: string; children?: ReactNode }) {
  return (
    <div className="flex flex-col lg:flex-row lg:items-end gap-3">
      <div className="min-w-0">
        {crumb && <p className="text-xs text-zinc-500 mb-0.5">{crumb}</p>}
        <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">{title}</h1>
      </div>
      <div className="lg:ml-auto flex flex-wrap items-center gap-2">{children}</div>
    </div>
  )
}

export function Empty({ text, action }: { text: string; action?: ReactNode }) {
  return (
    <div className="py-12 text-center">
      <p className="text-sm text-zinc-500">{text}</p>
      {action && <div className="mt-3 flex justify-center">{action}</div>}
    </div>
  )
}

export function Skeleton({ rows = 5 }: { rows?: number }) {
  return <div className="space-y-2 p-3">{Array.from({ length: rows }).map((_, i) => <div key={i} className="h-9 rounded-lg bg-zinc-100 dark:bg-zinc-800 animate-pulse" />)}</div>
}

export function Modal({ open, onClose, title, children, width = 'max-w-lg' }: { open: boolean; onClose: () => void; title: string; children: ReactNode; width?: string }) {
  useEffect(() => {
    if (!open) return
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [open, onClose])
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-start sm:items-center justify-center bg-black/40 p-3 overflow-y-auto" onMouseDown={e => { if (e.target === e.currentTarget) onClose() }}>
      <div role="dialog" aria-modal="true" aria-label={title} className={cn('w-full rounded-2xl bg-white dark:bg-zinc-900 shadow-xl border border-zinc-200 dark:border-zinc-800 motion-safe:animate-in motion-safe:fade-in motion-safe:zoom-in-95 duration-150', width)}>
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-zinc-100 dark:border-zinc-800">
          <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="h-8 w-8 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500">✕</button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  )
}

/** Sortable table header state. */
export function useSort<T>(rows: T[], initial: { key: keyof T | ((r: T) => string | number); dir: 'asc' | 'desc' }) {
  const [sort, setSort] = useState(initial)
  const get = (r: T) => (typeof sort.key === 'function' ? sort.key(r) : (r[sort.key] as unknown as string | number))
  const sorted = [...rows].sort((a, b) => {
    const x = get(a), y = get(b)
    const c = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''))
    return sort.dir === 'asc' ? c : -c
  })
  const by = (key: typeof initial.key) => setSort(s => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))
  return { sorted, by, sort }
}

export function downloadXlsx(filename: string, sheets: { name: string; rows: (string | number | null)[][] }[]) {
  import('xlsx').then((XLSX) => {
    const wb = XLSX.utils.book_new()
    for (const s of sheets) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(s.rows), s.name.slice(0, 31))
    XLSX.writeFile(wb, filename)
  })
}

/** Only the newest request may set state (month / filter switched quickly). */
export function useLatest() {
  const r = useRef(0)
  return () => { const id = ++r.current; return () => id === r.current }
}
