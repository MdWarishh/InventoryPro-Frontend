'use client'

import { useCallback, useEffect, useState } from 'react'
import {
  Target, Plus, Upload, Download, Search, LayoutGrid, List, X, Loader2,
  Users, CalendarClock, AlertCircle, TrendingUp, Sparkles, Activity, Columns3,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { Modal } from '@/components/ui/Modal'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { leadsService, apiError } from '@/services/leads.service'
import type { Lead, LeadBoardColumn, LeadFilters, LeadStage, LeadStats, StageDef } from '@/types/leads.types'
import { LeadBoard } from './_components/LeadBoard'
import { LeadList } from './_components/LeadList'
import { LeadFormModal, inputCls } from './_components/LeadFormModal'
import { LeadDrawer } from './_components/LeadDrawer'
import { ImportLeadsModal } from './_components/ImportLeadsModal'
import { StagesManager } from './_components/StagesManager'
import { SOURCES, INTERESTS, LOST_REASONS, exportLeads, findStage } from './_components/leadConfig'

type View = 'board' | 'list'
const PAGE_SIZE = 25

function StatCard({ label, value, sub, icon: Icon, tone, active, onClick }: {
  label: string; value: React.ReactNode; sub?: string; icon: React.ElementType
  tone: string; active?: boolean; onClick?: () => void
}) {
  return (
    <button type="button" onClick={onClick} disabled={!onClick}
      className={cn('text-left rounded-2xl border bg-white dark:bg-zinc-900 p-3.5 transition-all',
        'border-zinc-200 dark:border-zinc-800', onClick && 'hover:shadow-md hover:border-violet-300 cursor-pointer',
        active && 'ring-2 ring-violet-500 border-transparent')}>
      <div className="flex items-center gap-2">
        <span className={cn('w-7 h-7 rounded-lg flex items-center justify-center', tone)}><Icon className="w-3.5 h-3.5" /></span>
        <span className="text-[11px] font-medium text-zinc-500 leading-tight">{label}</span>
      </div>
      <p className="mt-2 text-xl font-bold text-zinc-900 dark:text-zinc-50 tabular-nums">{value}</p>
      {sub && <p className="text-[11px] text-zinc-400 mt-0.5">{sub}</p>}
    </button>
  )
}

export default function LeadsPage() {
  const { isSuperAdmin, isBranchAdmin, hasPermission } = useAuth()
  const { branchId } = useBranchFilter()
  // Page permission LEADS; managing stages stays admin-only.
  const isAdmin = isSuperAdmin || isBranchAdmin
  const canDelete = hasPermission('LEADS', 'canDelete')
  const canCreate = hasPermission('LEADS', 'canCreate')
  const canEdit = hasPermission('LEADS', 'canEdit')

  const [view, setView] = useState<View>('board')
  const [searchInput, setSearchInput] = useState('')
  const [filters, setFilters] = useState<LeadFilters>({})
  const [page, setPage] = useState(1)

  const [stages, setStages] = useState<StageDef[]>([])
  const [stagesOpen, setStagesOpen] = useState(false)
  const [columns, setColumns] = useState<LeadBoardColumn[]>([])
  const [list, setList] = useState<{ leads: Lead[]; total: number; pages: number }>({ leads: [], total: 0, pages: 1 })
  const [stats, setStats] = useState<LeadStats | null>(null)
  const [assignees, setAssignees] = useState<{ id: string; name: string }[]>([])
  const [loading, setLoading] = useState(true)

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Lead | null>(null)
  const [defaultStage, setDefaultStage] = useState<LeadStage>('')
  const [importOpen, setImportOpen] = useState(false)
  const [openId, setOpenId] = useState<string | null>(null)
  const [drawerKey, setDrawerKey] = useState(0)
  const [toDelete, setToDelete] = useState<Lead | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [exporting, setExporting] = useState(false)
  const [lostMove, setLostMove] = useState<{ id: string; stage: LeadStage; beforeId?: string; afterId?: string } | null>(null)
  const [lostReason, setLostReason] = useState('')

  // search box → filters (debounced)
  useEffect(() => {
    const t = setTimeout(() => { setFilters(f => ({ ...f, search: searchInput.trim() || undefined })); setPage(1) }, 350)
    return () => clearTimeout(t)
  }, [searchInput])

  const query: LeadFilters = { ...filters, ...(branchId ? { branchId } : {}) }
  const queryKey = JSON.stringify(query)

  const loadStats = useCallback(async () => {
    try { setStats(await leadsService.stats(branchId)) } catch { /* cards just stay empty */ }
  }, [branchId])

  const loadData = useCallback(async () => {
    setLoading(true)
    try {
      if (view === 'board') {
        const res = await leadsService.board(query)
        setColumns(res.columns)
        setStages(res.stages)
      } else {
        const res = await leadsService.list({ ...query, page, limit: PAGE_SIZE })
        setList({ leads: res.leads, total: res.pagination.total, pages: res.pagination.pages })
      }
    } catch (e) {
      toast.error(apiError(e, 'Could not load leads'))
    } finally { setLoading(false) }
  }, [view, queryKey, page]) // eslint-disable-line react-hooks/exhaustive-deps

  const loadStages = useCallback(async () => {
    try { setStages(await leadsService.stages()) } catch { /* board still loads them */ }
  }, [])

  useEffect(() => { loadStages() }, [loadStages])
  useEffect(() => { loadData() }, [loadData])
  useEffect(() => { loadStats() }, [loadStats])
  useEffect(() => {
    leadsService.assignees(branchId).then(setAssignees).catch(() => setAssignees([]))
  }, [branchId])

  const refreshAll = () => { loadData(); loadStats(); setDrawerKey(k => k + 1) }

  const setFilter = (k: keyof LeadFilters, v: string) => { setFilters(f => ({ ...f, [k]: v || undefined })); setPage(1) }
  const activeFilters = Object.entries(filters).filter(([, v]) => v).length
  const clearFilters = () => { setFilters({}); setSearchInput(''); setPage(1) }

  // ── move (drag & drop, card menu, list select, drawer) ──
  const applyLocalMove = (id: string, stage: LeadStage, beforeId?: string, afterId?: string) =>
    setColumns(cols => {
      const lead = cols.flatMap(c => c.leads).find(l => l.id === id)
      if (!lead) return cols
      const moved = { ...lead, stage }
      return cols.map(c => {
        const had = c.leads.some(l => l.id === id)
        let leads = c.leads.filter(l => l.id !== id)
        let count = c.count - (had ? 1 : 0)
        if (c.stage === stage) {
          let idx = afterId ? leads.findIndex(l => l.id === afterId) : beforeId ? leads.findIndex(l => l.id === beforeId) + 1 : 0
          if (idx < 0) idx = 0
          leads = [...leads.slice(0, idx), moved, ...leads.slice(idx)]
          count += 1
        }
        return { ...c, leads, count }
      })
    })

  const doMove = async (id: string, stage: LeadStage, beforeId?: string, afterId?: string, reason?: string) => {
    applyLocalMove(id, stage, beforeId, afterId)
    setList(l => ({ ...l, leads: l.leads.map(x => (x.id === id ? { ...x, stage } : x)) }))
    try {
      await leadsService.move(id, { stage, beforeId, afterId, ...(reason ? { lostReason: reason } : {}) })
      const label = findStage(stages, stage).name
      toast.success(`Moved to ${label}`)
      loadStats()
      if (reason) loadData()
    } catch (e) {
      toast.error(apiError(e, 'Could not move lead'))
      loadData()
    }
  }

  const requestMove = async (id: string, stage: LeadStage, beforeId?: string, afterId?: string) => {
    if (!canEdit) { toast.error('You do not have permission to move leads'); return }
    const current = [...columns.flatMap(c => c.leads), ...list.leads].find(l => l.id === id)
    if (findStage(stages, stage).type === 'LOST' && current?.stage !== stage) {
      setLostReason('')
      setLostMove({ id, stage, beforeId, afterId })
      return
    }
    await doMove(id, stage, beforeId, afterId)
  }

  const confirmDelete = async () => {
    if (!toDelete) return
    setDeleting(true)
    try {
      await leadsService.remove(toDelete.id)
      toast.success('Lead deleted')
      if (openId === toDelete.id) setOpenId(null)
      setToDelete(null)
      loadData(); loadStats()
    } catch (e) { toast.error(apiError(e, 'Could not delete')) }
    finally { setDeleting(false) }
  }

  const doExport = async () => {
    setExporting(true)
    try {
      const res = await leadsService.list({ ...query, all: true })
      if (!res.leads.length) { toast.error('No leads to export'); return }
      await exportLeads(res.leads, stages)
      toast.success(`${res.leads.length} leads exported`)
    } catch (e) { toast.error(apiError(e, 'Export failed')) }
    finally { setExporting(false) }
  }

  const openAdd = (stage: LeadStage = stages[0]?.key ?? '') => {
    if (!canCreate) { toast.error('You do not have permission to add leads'); return }
    setEditing(null); setDefaultStage(stage); setFormOpen(true)
  }
  const openEdit = (lead: Lead) => {
    if (!canEdit) { toast.error('You do not have permission to edit leads'); return }
    setEditing(lead); setFormOpen(true)
  }

  const followFilter = (v: LeadFilters['followUp']) => { setFilters(f => ({ ...f, followUp: f.followUp === v ? undefined : v })); setPage(1) }

  if (!hasPermission('LEADS', 'canView')) return <NoAccess page="Leads" />

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-5">

        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center shrink-0">
              <Target className="w-5 h-5 text-violet-600" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">Leads</h1>
              <p className="text-xs text-zinc-500 mt-0.5">Enquiry pipeline: drag a lead to move it to the next stage</p>
            </div>
          </div>
          <div className="sm:ml-auto flex flex-wrap gap-2">
            {isAdmin && (
              <button onClick={() => setStagesOpen(true)} className="h-9 px-3 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5">
                <Columns3 className="w-4 h-4" /> Stages
              </button>
            )}
            {canCreate && (
            <button onClick={() => setImportOpen(true)} className="h-9 px-3 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5">
              <Upload className="w-4 h-4" /> Import Excel
            </button>
            )}
            <button onClick={doExport} disabled={exporting} className="h-9 px-3 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5 disabled:opacity-60">
              {exporting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />} Export Excel
            </button>
            {canCreate && (
            <button onClick={() => openAdd()} className="h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Add Lead
            </button>
            )}
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
          <StatCard label="Total Leads" value={stats?.total ?? '—'} icon={Users} tone="bg-sky-50 text-sky-600 dark:bg-sky-950/40" />
          <StatCard label="Open (in pipeline)" value={stats?.open ?? '—'} icon={Activity} tone="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40" />
          <StatCard label="Today's Follow-ups" value={stats?.todayFollowUps ?? '—'} sub="Click to filter" icon={CalendarClock}
            tone="bg-amber-50 text-amber-600 dark:bg-amber-950/40" active={filters.followUp === 'today'} onClick={() => followFilter('today')} />
          <StatCard label="Overdue Follow-ups" value={stats?.overdue ?? '—'} sub="Click to filter" icon={AlertCircle}
            tone="bg-rose-50 text-rose-600 dark:bg-rose-950/40" active={filters.followUp === 'overdue'} onClick={() => followFilter('overdue')} />
          <StatCard label="New this month" value={stats?.newThisMonth ?? '—'} icon={Sparkles} tone="bg-violet-50 text-violet-600 dark:bg-violet-950/40" />
          <StatCard label="Converted this month" value={stats?.convertedThisMonth ?? '—'} sub={stats ? `${stats.conversionRate}% overall conversion` : undefined}
            icon={TrendingUp} tone="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/40" />
        </div>

        {/* Toolbar */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-3 space-y-3">
          <div className="flex flex-col md:flex-row gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input className={cn(inputCls, 'pl-9')} placeholder="Search name, mobile, city or referred by…" value={searchInput} onChange={e => setSearchInput(e.target.value)} />
            </div>
            <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 p-0.5 bg-zinc-50 dark:bg-zinc-800/50 self-start">
              {([['board', LayoutGrid, 'Pipeline'], ['list', List, 'List']] as const).map(([v, Icon, label]) => (
                <button key={v} onClick={() => { setView(v); setPage(1) }}
                  className={cn('h-8 px-3 rounded-md text-xs font-semibold inline-flex items-center gap-1.5',
                    view === v ? 'bg-white dark:bg-zinc-900 shadow-sm text-violet-700 dark:text-violet-300' : 'text-zinc-500')}>
                  <Icon className="w-3.5 h-3.5" /> {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2">
            <select className={inputCls} value={filters.source ?? ''} onChange={e => setFilter('source', e.target.value)}>
              <option value="">All sources</option>
              {SOURCES.map(s => <option key={s}>{s}</option>)}
            </select>
            <select className={inputCls} value={filters.interest ?? ''} onChange={e => setFilter('interest', e.target.value)}>
              <option value="">All interests</option>
              {INTERESTS.map(s => <option key={s}>{s}</option>)}
            </select>
            <select className={inputCls} value={filters.assignedToId ?? ''} onChange={e => setFilter('assignedToId', e.target.value)}>
              <option value="">All staff</option>
              <option value="none">Not assigned</option>
              {assignees.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
            <select className={inputCls} value={filters.followUp ?? ''} onChange={e => setFilter('followUp', e.target.value)}>
              <option value="">Any follow-up</option>
              <option value="today">Due today</option>
              <option value="overdue">Overdue</option>
              <option value="upcoming">Upcoming</option>
            </select>
            {view === 'list' ? (
              <select className={inputCls} value={filters.stage ?? ''} onChange={e => setFilter('stage', e.target.value)}>
                <option value="">All stages</option>
                {stages.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}
              </select>
            ) : <div className="hidden lg:block" />}
            <input type="date" title="Added from" className={inputCls} value={filters.from ?? ''} onChange={e => setFilter('from', e.target.value)} />
            <input type="date" title="Added to" className={inputCls} value={filters.to ?? ''} onChange={e => setFilter('to', e.target.value)} />
          </div>
          {activeFilters > 0 && (
            <button onClick={clearFilters} className="text-xs font-medium text-violet-600 inline-flex items-center gap-1">
              <X className="w-3.5 h-3.5" /> Clear filters ({activeFilters})
            </button>
          )}
        </div>

        {/* Board / List */}
        {view === 'board' ? (
          <LeadBoard stages={stages} columns={columns} loading={loading} onOpen={l => setOpenId(l.id)} onAdd={openAdd} onMove={requestMove} />
        ) : (
          <LeadList
            stages={stages}
            leads={list.leads} loading={loading} page={page} pages={list.pages} total={list.total}
            onPage={setPage} onOpen={l => setOpenId(l.id)} onEdit={openEdit} onDelete={setToDelete}
            onStage={(l, s) => requestMove(l.id, s)} canDelete={canDelete} showBranch={isSuperAdmin && !branchId}
            startIndex={(page - 1) * PAGE_SIZE}
          />
        )}
      </div>

      <LeadFormModal stages={stages} open={formOpen} onClose={() => setFormOpen(false)} lead={editing} defaultStage={defaultStage}
        branchId={branchId} assignees={assignees} onSaved={() => refreshAll()} />
      <ImportLeadsModal stages={stages} open={importOpen} onClose={() => setImportOpen(false)} onDone={() => refreshAll()} branchId={branchId} />
      <LeadDrawer stages={stages} leadId={openId} onClose={() => setOpenId(null)} onEdit={openEdit} onDelete={setToDelete}
        onMove={(id, stage) => requestMove(id, stage)} canDelete={canDelete} refreshKey={drawerKey} />
      <ConfirmDialog open={!!toDelete} onClose={() => setToDelete(null)} onConfirm={confirmDelete} isLoading={deleting}
        title="Delete this lead?" description={toDelete ? `${toDelete.name} (${toDelete.mobile}) and its history will be removed.` : undefined} />

      <StagesManager open={stagesOpen} onClose={() => setStagesOpen(false)}
        onChanged={() => { loadStages(); loadData(); loadStats() }} />

      <Modal open={!!lostMove} onClose={() => setLostMove(null)} title={`Move to ${lostMove ? findStage(stages, lostMove.stage).name : 'Lost'}`} description="Why was this lead lost? (optional)" size="sm">
        <div className="flex flex-wrap gap-1.5">
          {LOST_REASONS.map(r => (
            <button key={r} onClick={() => setLostReason(r)}
              className={cn('h-8 px-3 rounded-full text-xs font-medium border',
                lostReason === r ? 'bg-rose-600 text-white border-rose-600' : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300')}>
              {r}
            </button>
          ))}
        </div>
        <div className="flex justify-end gap-2 mt-5">
          <button onClick={() => setLostMove(null)} className="h-9 px-4 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700">Cancel</button>
          <button onClick={() => { const m = lostMove!; setLostMove(null); doMove(m.id, m.stage, m.beforeId, m.afterId, lostReason || undefined).then(() => setDrawerKey(k => k + 1)) }}
            className="h-9 px-4 rounded-lg text-sm font-semibold bg-rose-600 hover:bg-rose-700 text-white">Mark Lost</button>
        </div>
      </Modal>
    </div>
  )
}
