'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Download, Eye, Loader2, Pencil, Plus, Search, Truck, X, FileDown } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { branchesService } from '@/services/branches.service'
import { deliveryChallanService as svc, apiError } from '@/services/deliveryChallan.service'
import type { ChallanFilters, ChallanSummary, DeliveryChallan } from '@/types/deliveryChallan.types'
import {
  inputCls, CHALLAN_TYPES, STATUS_META, STATUSES, inr, fmtDate, itemsSummary, statusLabel, exportChallans,
} from './_components/challanConfig'

// Month bounds (IST) as YYYY-MM-DD.
const monthRange = (offset = 0) => {
  const ist = new Date(Date.now() + 5.5 * 3600e3)
  const y = ist.getUTCFullYear(), m = ist.getUTCMonth() + offset
  const from = new Date(Date.UTC(y, m, 1)).toISOString().slice(0, 10)
  const to = new Date(Date.UTC(y, m + 1, 0)).toISOString().slice(0, 10)
  return { from, to }
}
const PERIODS = [
  { key: 'this', label: 'This month', ...monthRange(0) },
  { key: 'last', label: 'Last month', ...monthRange(-1) },
  { key: 'all', label: 'All time', from: '', to: '' },
  { key: 'custom', label: 'Custom dates', from: '', to: '' },
] as const
type PeriodKey = typeof PERIODS[number]['key']

const periodLabel = (from?: string, to?: string) => {
  if (!from && !to) return 'All time'
  const f = (d: string) => new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' })
  const thisM = monthRange(0)
  if (from === thisM.from && to === thisM.to)
    return new Date(from).toLocaleDateString('en-GB', { month: 'short', year: 'numeric', timeZone: 'UTC' })
  return `${from ? f(from) : '…'} – ${to ? f(to) : '…'}`
}

function Stat({ label, value, sub, tone, onClick, active }: {
  label: string; value: React.ReactNode; sub?: string; tone: string; onClick?: () => void; active?: boolean
}) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cn('text-left rounded-2xl border bg-white dark:bg-zinc-900 p-4 transition-colors',
        active ? 'border-violet-400 ring-2 ring-violet-500/20' : 'border-zinc-200 dark:border-zinc-800',
        onClick && 'hover:border-violet-300 cursor-pointer')}>
      <p className={cn('text-xs font-medium', tone === 'text-rose-600' ? 'text-rose-600' : 'text-zinc-500')}>{label}</p>
      <p className={cn('text-3xl font-bold mt-1', tone)}>{value}</p>
      {sub && <p className="text-xs text-zinc-500 mt-1">{sub}</p>}
    </button>
  )
}

export default function DeliveryChallansPage() {
  const router = useRouter()
  const { isSuperAdmin, hasPermission } = useAuth()
  const canCreate = hasPermission('DELIVERY_CHALLANS', 'canCreate')
  const canEdit = hasPermission('DELIVERY_CHALLANS', 'canEdit')
  const { branchId: globalBranchId } = useBranchFilter()

  const [searchInput, setSearchInput] = useState('')
  const [period, setPeriod] = useState<PeriodKey>('this')
  const [filters, setFilters] = useState<ChallanFilters>({ from: PERIODS[0].from, to: PERIODS[0].to })
  const [page, setPage] = useState(1)
  const [rows, setRows] = useState<DeliveryChallan[]>([])
  const [summary, setSummary] = useState<ChallanSummary | null>(null)
  const [pages, setPages] = useState({ total: 0, totalPages: 1 })
  const [loading, setLoading] = useState(true)
  const [exporting, setExporting] = useState(false)
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([])

  useEffect(() => {
    if (isSuperAdmin) branchesService.getAll().then(l => setBranches(l.map(b => ({ id: b.id, name: b.name })))).catch(() => {})
  }, [isSuperAdmin])

  useEffect(() => {
    const t = setTimeout(() => { setFilters(f => ({ ...f, search: searchInput.trim() || undefined })); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [searchInput])

  const branchId = filters.branchId !== undefined ? filters.branchId : globalBranchId
  const query: ChallanFilters = { ...filters, branchId: branchId || undefined, page, limit: 50 }

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await svc.list(query)
      setRows(res.challans)
      setSummary(res.summary)
      setPages({ total: res.pagination.total, totalPages: res.pagination.totalPages })
    } catch (e) { toast.error(apiError(e, 'Could not load challans')) }
    finally { setLoading(false) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [JSON.stringify(query)])
  useEffect(() => { load() }, [load])

  const setFilter = (k: keyof ChallanFilters, v: string) => { setFilters(f => ({ ...f, [k]: v || undefined })); setPage(1) }
  const choosePeriod = (k: PeriodKey) => {
    setPeriod(k)
    if (k !== 'custom') {
      const p = PERIODS.find(x => x.key === k)!
      setFilters(f => ({ ...f, from: p.from || undefined, to: p.to || undefined }))
      setPage(1)
    }
  }
  const statusCard = (s: string) => { setFilters(f => ({ ...f, status: f.status === s ? undefined : s })); setPage(1) }
  const activeFilters = [filters.search, filters.type, filters.status, filters.branchId].filter(Boolean).length + (period !== 'this' ? 1 : 0)
  const clearFilters = () => {
    setSearchInput(''); setPeriod('this')
    setFilters({ from: PERIODS[0].from, to: PERIODS[0].to }); setPage(1)
  }

  const doExport = async () => {
    setExporting(true)
    try {
      const res = await svc.list({ ...query, page: undefined, limit: undefined, all: true })
      if (!res.challans.length) { toast.error('No challans to export'); return }
      await exportChallans(res.challans)
      toast.success(`${res.challans.length} challans exported`)
    } catch (e) { toast.error(apiError(e, 'Export failed')) }
    finally { setExporting(false) }
  }

  const iconBtn = 'w-7 h-7 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center text-zinc-600 dark:text-zinc-300'

  if (!hasPermission('DELIVERY_CHALLANS', 'canView')) return <NoAccess page="Delivery Challans" />

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center shrink-0">
              <Truck className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">Delivery Challans</h1>
              <p className="text-xs text-zinc-500 mt-0.5">Goods sent out for repair, return or stock transfer. Challans do not change stock.</p>
            </div>
          </div>
          <div className="sm:ml-auto flex flex-wrap gap-2">
            <button onClick={doExport} disabled={exporting} className="h-9 px-3 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 disabled:opacity-60">
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export Excel
            </button>
            {canCreate && (
            <Link href="/dashboard/delivery-challans/new" className="h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> New Delivery Challan
            </Link>
            )}
          </div>
        </div>

        {/* Cards */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Stat label={`Total DCs · ${periodLabel(filters.from, filters.to)}`} value={summary?.total ?? '—'} tone="text-zinc-900 dark:text-zinc-50"
            sub={summary ? `Value ${inr(summary.totalValue)} (excl. cancelled)` : undefined} />
          <Stat label="Out · pending return" value={summary?.outCount ?? '—'} tone="text-sky-600"
            sub={summary ? `${inr(summary.outValue)} stock outside clinic` : undefined}
            onClick={() => statusCard('OUT')} active={filters.status === 'OUT'} />
          <Stat label="Overdue" value={summary?.overdue ?? '—'} tone="text-rose-600"
            sub="Return date passed — follow up" onClick={() => statusCard('OVERDUE')} active={filters.status === 'OVERDUE'} />
          <Stat label="Returned / Received" value={summary?.closed ?? '—'} tone="text-emerald-600"
            sub={summary ? `${summary.cancelled} cancelled · ${summary.drafts} draft` : undefined} />
        </div>

        {/* Filters */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 space-y-2">
          <div className="flex flex-col lg:flex-row gap-2">
            <div className="relative flex-1 min-w-0 lg:min-w-[260px]">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input className={cn(inputCls, 'pl-9')} placeholder="Search DC no., party, item, serial no., tracking…" value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            </div>
            <div className={cn('grid grid-cols-2 gap-2', isSuperAdmin ? 'sm:grid-cols-4 lg:w-[640px] xl:w-[760px]' : 'sm:grid-cols-3 lg:w-[480px] xl:w-[570px]')}>
              <select className={inputCls} value={filters.type ?? ''} onChange={e => setFilter('type', e.target.value)}>
                <option value="">All types</option>
                {CHALLAN_TYPES.map(t => <option key={t}>{t}</option>)}
              </select>
              <select className={inputCls} value={filters.status ?? ''} onChange={e => setFilter('status', e.target.value)}>
                <option value="">All statuses</option>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
                <option value="OUT">Out (pending return)</option>
                <option value="OVERDUE">Overdue</option>
              </select>
              {isSuperAdmin ? (
                <select className={inputCls} value={filters.branchId ?? (globalBranchId || '')}
                  onChange={e => { setFilters(f => ({ ...f, branchId: e.target.value || null })); setPage(1) }}>
                  <option value="">All branches</option>
                  {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              ) : null}
              <select className={inputCls} value={period} onChange={e => choosePeriod(e.target.value as PeriodKey)}>
                {PERIODS.map(p => <option key={p.key} value={p.key}>{p.key === 'this' ? `${p.label} (${periodLabel(p.from, p.to)})` : p.label}</option>)}
              </select>
            </div>
          </div>
          {period === 'custom' && (
            <div className="flex flex-wrap items-center gap-2">
              <input type="date" className={cn(inputCls, 'w-44')} value={filters.from ?? ''} onChange={e => setFilter('from', e.target.value)} />
              <span className="text-xs text-zinc-500">to</span>
              <input type="date" className={cn(inputCls, 'w-44')} value={filters.to ?? ''} onChange={e => setFilter('to', e.target.value)} />
            </div>
          )}
          {activeFilters > 0 && (
            <button onClick={clearFilters} className="text-xs font-medium text-violet-600 inline-flex items-center gap-1">
              <X className="w-3.5 h-3.5" /> Clear filters
            </button>
          )}
        </div>

        {/* Table */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-[13px]">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-800/60 text-[11px] uppercase tracking-wide text-zinc-500 border-b border-zinc-200 dark:border-zinc-800">
                  <th className="text-left font-semibold px-4 py-3">DC No.</th>
                  <th className="text-left font-semibold px-3 py-3">Date</th>
                  <th className="text-left font-semibold px-3 py-3">Party / Consignee</th>
                  <th className="text-left font-semibold px-3 py-3 hidden 2xl:table-cell">Type</th>
                  <th className="text-left font-semibold px-3 py-3">Items</th>
                  <th className="text-right font-semibold px-3 py-3">Value</th>
                  <th className="text-left font-semibold px-3 py-3">Courier / Tracking</th>
                  <th className="text-left font-semibold px-3 py-3 hidden 2xl:table-cell">Return by</th>
                  <th className="text-left font-semibold px-3 py-3">Status</th>
                  <th className="text-left font-semibold px-3 py-3 pr-4">Actions</th>
                </tr>
              </thead>
              <tbody>
                {loading && !rows.length ? (
                  <tr><td colSpan={10} className="py-16 text-center"><Loader2 className="w-5 h-5 animate-spin text-zinc-400 inline" /></td></tr>
                ) : rows.length === 0 ? (
                  <tr><td colSpan={10} className="py-16 text-center text-sm text-zinc-500">
                    No challans here yet.{canCreate && <> <Link href="/dashboard/delivery-challans/new" className="text-violet-600 font-medium hover:underline">Create the first one</Link></>}
                  </td></tr>
                ) : rows.map(c => {
                  const meta = STATUS_META[c.status]
                  const cancelled = c.status === 'CANCELLED'
                  const city = [c.consigneeState].filter(Boolean).join(', ')
                  return (
                    <tr key={c.id} className={cn('border-b border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50/70 dark:hover:bg-zinc-800/40', loading && 'opacity-60')}>
                      <td className="px-4 py-3">
                        <Link href={`/dashboard/delivery-challans/${c.id}`} className="font-semibold text-violet-700 dark:text-violet-300 hover:underline whitespace-nowrap">{c.challanNumber}</Link>
                        <div className="text-xs text-zinc-500">{c.branch?.name}</div>
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap text-zinc-700 dark:text-zinc-300">
                        {fmtDate(c.date)}
                        <div className="2xl:hidden text-xs text-zinc-500">{c.type}</div>
                      </td>
                      <td className="px-3 py-3 max-w-[160px]">
                        <div className="font-medium text-zinc-900 dark:text-zinc-100 truncate" title={c.consigneeName}>{c.consigneeName}</div>
                        {city && <div className="text-xs text-zinc-500 truncate">{city}</div>}
                      </td>
                      <td className="px-3 py-3 text-zinc-700 dark:text-zinc-300 max-w-[130px] hidden 2xl:table-cell">{c.type}</td>
                      <td className="px-3 py-3 max-w-[160px]">
                        <div className="text-zinc-900 dark:text-zinc-100 truncate" title={c.items.map(i => i.productName).join(', ')}>{c.items.map(i => i.productName).join(', ')}</div>
                        <div className="text-xs text-zinc-500">{itemsSummary(c)}</div>
                      </td>
                      <td className={cn('px-3 py-3 text-right font-semibold whitespace-nowrap', cancelled ? 'line-through text-zinc-400' : 'text-zinc-900 dark:text-zinc-100')}>{inr(c.totalValue)}</td>
                      <td className="px-3 py-3 max-w-[130px]">
                        <div className="text-zinc-700 dark:text-zinc-300 truncate" title={c.transporter ?? ''}>{c.transporter || '—'}</div>
                        <div className="text-xs text-zinc-500">{c.trackingNumber || '—'}</div>
                      </td>
                      <td className={cn('px-3 py-3 whitespace-nowrap hidden 2xl:table-cell', c.overdue ? 'text-rose-600 font-semibold' : 'text-zinc-700 dark:text-zinc-300')}>
                        {c.expectedReturnDate ? fmtDate(c.expectedReturnDate) : '—'}
                      </td>
                      <td className="px-3 py-3">
                        <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full whitespace-nowrap',
                          c.overdue ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' : meta.cls)}>
                          {statusLabel(c)}
                        </span>
                        {c.expectedReturnDate && (
                          <div className={cn('2xl:hidden text-[11px] mt-1 whitespace-nowrap', c.overdue ? 'text-rose-600 font-semibold' : 'text-zinc-500')}>
                            Return by {fmtDate(c.expectedReturnDate)}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-3">
                        <div className="flex gap-1">
                          <Link href={`/dashboard/delivery-challans/${c.id}`} title="View" className={iconBtn}><Eye className="w-3.5 h-3.5" /></Link>
                          {canEdit && <Link href={`/dashboard/delivery-challans/${c.id}/edit`} title="Edit" className={iconBtn}><Pencil className="w-3.5 h-3.5" /></Link>}
                          <button onClick={() => router.push(`/dashboard/delivery-challans/${c.id}?print=1`)} title="Download PDF" className={iconBtn}><FileDown className="w-3.5 h-3.5" /></button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-500">
          <span>
            {pages.total ? `Showing ${(page - 1) * 50 + 1}–${Math.min(page * 50, pages.total)} of ${pages.total} challans · newest first` : ''}
          </span>
          {pages.totalPages > 1 && (
            <div className="flex items-center gap-2">
              <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-50">Previous</button>
              <span>Page {page} of {pages.totalPages}</span>
              <button disabled={page >= pages.totalPages} onClick={() => setPage(p => p + 1)} className="h-8 px-3 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-50">Next</button>
            </div>
          )}
          <span className="hidden md:inline">Click a DC No. to open it · Edit opens the same form, pre-filled</span>
        </div>
      </div>
    </div>
  )
}
