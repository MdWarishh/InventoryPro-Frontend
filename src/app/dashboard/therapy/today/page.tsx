'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { CalendarClock, Loader2, Plus, RotateCcw, Users } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Attendance, Child, Preview, Session, TodayData, TodayRow } from '@/types/therapy.types'
import {
  ATTENDANCE_META, Empty, Kpi, Modal, PackagePill, PageTitle, Pill, Skeleton, ageOf, btn, card, fmtDate, fmtTime, inputCls, labelCls, td, th, todayIST, useLatest, monthLabel,
} from '../_components/ui'
import { ChildSearch, useMasters, useOneBranch } from '../_components/hooks'

const ADD_ATTENDANCE: Attendance[] = ['PRESENT', 'MAKEUP', 'ABSENT_INFORMED', 'ABSENT_NOT_INFORMED']

export default function TodaySessionsPage() {
  const { hasPermission } = useAuth()
  const canView = hasPermission('THERAPY_SESSIONS', 'canView')
  const canCreate = hasPermission('THERAPY_SESSIONS', 'canCreate')
  const canEdit = hasPermission('THERAPY_SESSIONS', 'canEdit')
  const { branchId, setBranchId, branches, isSuperAdmin } = useOneBranch()
  const [date, setDate] = useState(todayIST())
  const [data, setData] = useState<TodayData | null>(null)
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState<string | null>(null)
  const [absentFor, setAbsentFor] = useState<string | null>(null)
  const [group, setGroup] = useState<TodayRow | null>(null)
  const [editing, setEditing] = useState<Session | null>(null)
  const [timeFormat, setTimeFormat] = useState<'12h' | '24h'>('24h')
  const [focusIdx, setFocusIdx] = useState(-1)
  const searchRef = useRef<HTMLInputElement>(null)
  const rowRefs = useRef<(HTMLTableRowElement | null)[]>([])

  useEffect(() => { therapyApi.settings().then(s => setTimeFormat(s.timeFormat)).catch(() => {}) }, [])

  const latest = useLatest()
  const load = useCallback(async (quiet = false) => {
    if (!branchId) return
    if (!quiet) setLoading(true)
    const ok = latest()
    try { const d = await therapyApi.today(date, branchId); if (ok()) setData(d) }
    catch (e) { toast.error(apiError(e, "Could not load today's sessions")) }
    finally { setLoading(false) }
  }, [date, branchId])
  const allowed = hasPermission('THERAPY_SESSIONS', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])

  // Keyboard: "/" focuses child search; P / A mark the focused row.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement
      if (t.closest('input, textarea, select, [role=dialog]')) return
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus() }
      const row = focusIdx >= 0 ? data?.rows[focusIdx] : null
      if (!row || row.kind === 'GROUP' || row.session || !canCreate) return
      if (e.key === 'p' || e.key === 'P') { e.preventDefault(); mark(row, 'PRESENT') }
      if (e.key === 'a' || e.key === 'A') { e.preventDefault(); setAbsentFor(rowKey(row)) }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /** Optimistic mark: the row and KPIs change at once, then the server confirms. */
  async function mark(row: TodayRow, attendance: Attendance) {
    if (!row.child) return
    const key = rowKey(row)
    setAbsentFor(null)
    setBusy(key)
    const before = data
    const fake = { id: 'pending', attendance, startTime: row.startTime, endTime: row.endTime } as Session
    setData(d => d && ({
      ...d,
      kpis: {
        ...d.kpis, toMark: Math.max(0, d.kpis.toMark - 1),
        present: d.kpis.present + (attendance === 'PRESENT' || attendance === 'MAKEUP' ? 1 : 0),
        absent: d.kpis.absent + (attendance.startsWith('ABSENT') ? 1 : 0),
      },
      rows: d.rows.map(r => (rowKey(r) === key ? { ...r, session: fake } : r)),
    }))
    try {
      const res = await therapyApi.createSession({
        date, childId: row.child.id, therapyTypeId: row.therapyType.id, therapistId: row.therapist.id,
        startTime: row.startTime, endTime: row.endTime, attendance,
      })
      const id = res.session.id
      toast.success(`${row.child.name}: ${ATTENDANCE_META[attendance].label}`, {
        duration: 5000,
        action: { label: 'Undo', onClick: () => therapyApi.undoSession(id).then(() => load(true)).catch(e => toast.error(apiError(e))) },
      })
      load(true)
    } catch (e) {
      setData(before)
      toast.error(apiError(e, 'Could not save'))
    } finally { setBusy(null) }
  }

  const action = (r: TodayRow) => (
    <>
                        {r.kind === 'GROUP' ? (
                          <button className={cn(btn.outline, 'border-emerald-300 text-emerald-700')} disabled={!canCreate} onClick={() => setGroup(r)}>
                            <Users className="w-4 h-4" /> Mark attendance ({r.children?.filter(c => c.session && (c.session.attendance === 'PRESENT' || c.session.attendance === 'MAKEUP')).length ?? 0}/{r.children?.length})
                          </button>
                        ) : r.session ? (
                          <button disabled={!canEdit || r.session.id === 'pending'} onClick={() => setEditing(r.session!)} title={canEdit ? 'Change' : undefined}
                            className="disabled:cursor-default">
                            <Pill cls={cn(ATTENDANCE_META[r.session.attendance].cls, 'transition-all duration-200')}>
                              {r.session.id === 'pending' && <Loader2 className="w-3 h-3 animate-spin" />}
                              {ATTENDANCE_META[r.session.attendance].label}
                              {(r.session.startTime || r.session.endTime) && ` · ${fmtTime(r.session.startTime, timeFormat)}${r.session.endTime ? '–' + fmtTime(r.session.endTime, timeFormat) : ''}`}
                            </Pill>
                          </button>
                        ) : canCreate ? (
                          <div className="relative flex flex-nowrap gap-1.5">
                            <button className={cn(btn.outline, 'h-10 min-w-[80px] border-emerald-300 text-emerald-700 hover:bg-emerald-50')} disabled={busy === rowKey(r)} onClick={() => mark(r, 'PRESENT')}>Present</button>
                            <button className={cn(btn.outline, 'h-10 min-w-[72px]')} disabled={busy === rowKey(r)} onClick={() => setAbsentFor(absentFor === rowKey(r) ? null : rowKey(r))} aria-expanded={absentFor === rowKey(r)}>Absent</button>
                            <button className={cn(btn.outline, 'h-10 w-10 px-0')} disabled={busy === rowKey(r)} onClick={() => mark(r, 'RESCHEDULED')} title="Reschedule" aria-label="Reschedule"><CalendarClock className="w-4 h-4" /></button>
                            {absentFor === rowKey(r) && (
                              <div className="absolute z-20 top-11 right-0 w-56 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-1.5 motion-safe:animate-in motion-safe:fade-in duration-150">
                                <button className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-amber-50 dark:hover:bg-amber-950/30" onClick={() => mark(r, 'ABSENT_INFORMED')}>
                                  <span className="font-medium">Informed</span><span className="block text-xs text-zinc-500">No session used</span></button>
                                <button className="w-full text-left px-3 py-2 rounded-lg text-sm hover:bg-rose-50 dark:hover:bg-rose-950/30" onClick={() => mark(r, 'ABSENT_NOT_INFORMED')}>
                                  <span className="font-medium">Not informed</span><span className="block text-xs text-zinc-500">1 session used (child charged)</span></button>
                              </div>
                            )}
                          </div>
                        ) : <span className="text-xs text-zinc-400">Not marked</span>}
    </>
  )

  if (!canView) return <NoAccess page="Today's Sessions" />
  const k = data?.kpis

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb="Reception · Daily entry" title="Today's Sessions">
        <input type="date" aria-label="Date" className={cn(inputCls, 'w-44')} value={date} onChange={e => setDate(e.target.value || todayIST())} />
        {isSuperAdmin && (
          <select aria-label="Branch" className={cn(inputCls, 'w-48')} value={branchId} onChange={e => setBranchId(e.target.value)}>
            {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
        )}
      </PageTitle>

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-5 gap-3">
        <Kpi label={date === todayIST() ? 'Scheduled today' : `Scheduled · ${fmtDate(date)}`} value={k?.scheduled ?? '—'} />
        <Kpi label="Present (done)" value={k?.present ?? '—'} tone="text-emerald-600" />
        <Kpi label="Absent" value={k?.absent ?? '—'} tone="text-rose-600" />
        <Kpi label="Still to mark" value={k?.toMark ?? '—'} tone="text-violet-600" />
        <Kpi label="Packages ending (≤3 left)" value={k?.packagesEnding ?? '—'} danger={!!k?.packagesEnding}
          tone="text-rose-600">
          {!!k?.packagesEnding && <Link href="/dashboard/therapy/packages" className="text-xs font-semibold text-rose-700 underline">Send reminders →</Link>}
        </Kpi>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4 items-start">
        <div className="space-y-2 min-w-0">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">Schedule — auto-filled from each child&apos;s weekly plan</h2>
            <p className="text-xs text-zinc-500">Tap Present / Absent. Shortcuts: <kbd className="px-1 rounded bg-zinc-100 dark:bg-zinc-800">/</kbd> search · <kbd className="px-1 rounded bg-zinc-100 dark:bg-zinc-800">P</kbd> / <kbd className="px-1 rounded bg-zinc-100 dark:bg-zinc-800">A</kbd> on a selected row</p>
          </div>
          <div className={cn(card, 'overflow-x-auto')}>
            {loading ? <Skeleton rows={6} /> : !data?.rows.length ? (
              <Empty text="No sessions planned for this day. Add a child's weekly plan from their profile, or add a walk-in session." />
            ) : (<>
              <ul className="md:hidden divide-y divide-zinc-100 dark:divide-zinc-800">
                {data.rows.map(r => (
                  <li key={rowKey(r)} className="p-3 space-y-2">
                    <div className="flex items-start gap-3">
                      <span className="text-sm font-semibold tabular-nums text-zinc-700 dark:text-zinc-300 w-16 shrink-0">{fmtTime(r.startTime, timeFormat) || '—'}</span>
                      <div className="min-w-0 flex-1">
                        {r.kind === 'GROUP' ? <p className="font-medium">{r.therapyType.name} · {r.children?.length} children</p>
                          : <Link href={`/dashboard/therapy/children/${r.child!.id}`} className="font-medium text-violet-700 dark:text-violet-400">{r.child!.name}</Link>}
                        <p className="text-xs text-zinc-500">{r.therapyType.name} · {r.therapist.name}</p>
                      </div>
                      {r.kind !== 'GROUP' && !r.therapyType.isAssessment && <PackagePill p={r.package} />}
                    </div>
                    <div className="pl-[76px]">{action(r)}</div>
                  </li>
                ))}
              </ul>
              <table className="hidden md:table w-full min-w-[640px]">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                  <tr><th className={th}>Time</th><th className={th}>Child</th><th className={th}>Therapy</th><th className={th}>Therapist</th><th className={th}>Package left</th><th className={th}>Attendance</th></tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {data.rows.map((r, i) => (
                    <tr key={rowKey(r)} ref={el => { rowRefs.current[i] = el }} tabIndex={0} onFocus={() => setFocusIdx(i)}
                      className={cn('outline-none transition-colors duration-200 focus:bg-violet-50/60 dark:focus:bg-violet-950/20', r.kind === 'EXTRA' && 'bg-zinc-50/50 dark:bg-zinc-800/20')}>
                      <td className={cn(td, 'tabular-nums whitespace-nowrap')}>{fmtTime(r.startTime, timeFormat) || '—'}</td>
                      <td className={td}>
                        {r.kind === 'GROUP' ? (
                          <><p className="font-medium text-zinc-900 dark:text-zinc-100">{r.therapyType.name}</p><p className="text-xs text-zinc-500">{r.children?.length} children enrolled</p></>
                        ) : (
                          <>
                            <Link href={`/dashboard/therapy/children/${r.child!.id}`} className="font-medium text-violet-700 dark:text-violet-400 hover:underline">{r.child!.name}</Link>
                            <p className="text-xs text-zinc-500">{r.child!.code}{ageOf(r.child!.dob) != null ? ` · ${ageOf(r.child!.dob)} yrs` : ''}{r.kind === 'EXTRA' ? ' · extra' : ''}</p>
                          </>
                        )}
                      </td>
                      <td className={td}>{r.therapyType.name}</td>
                      <td className={td}>{r.therapist.name}</td>
                      <td className={td}>
                        {r.kind === 'GROUP' ? <span className="text-sm text-zinc-500">Per child</span>
                          : r.therapyType.isAssessment ? <span className="text-sm text-zinc-500">One-time</span>
                          : <PackagePill p={r.package} />}
                        {r.session?.unpaidSession && <p className="text-[11px] text-rose-600 font-medium mt-0.5">Unpaid session — renew</p>}
                      </td>
                      <td className={td}>{action(r)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>)}
          </div>
        </div>

        {canCreate && <AddSession date={date} branchId={branchId} searchRef={searchRef} onSaved={() => load(true)} />}
      </div>

      {group && <GroupModal row={group} date={date} onClose={() => setGroup(null)} onSaved={() => { setGroup(null); load(true) }} />}
      {editing && <EditSession session={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); load(true) }} canDelete={hasPermission('THERAPY_SESSIONS', 'canDelete')} />}
    </div>
  )
}

const rowKey = (r: TodayRow) => r.kind === 'GROUP' ? `g-${r.key}` : r.scheduleId ? `s-${r.scheduleId}` : `x-${r.session?.id}`

// ── Right panel: walk-in / extra session with live "on save" preview ─────────
function AddSession({ date, branchId, searchRef, onSaved }: { date: string; branchId: string; searchRef: React.RefObject<HTMLInputElement>; onSaved: () => void }) {
  const { types, therapists } = useMasters(branchId)
  const [child, setChild] = useState<Child | null>(null)
  const [therapyTypeId, setTherapyTypeId] = useState('')
  const [therapistId, setTherapistId] = useState('')
  const [startTime, setStart] = useState('')
  const [endTime, setEnd] = useState('')
  const [attendance, setAttendance] = useState<Attendance>('PRESENT')
  const [note, setNote] = useState('')
  const [preview, setPreview] = useState<Preview | null>(null)
  const [saving, setSaving] = useState(false)
  const [plan, setPlan] = useState<{ therapyTypeId: string; therapistId: string; startTime: string; endTime: string | null }[]>([])

  // Therapist comes from the child's weekly plan for that therapy (changeable).
  useEffect(() => {
    setPlan([])
    if (!child) return
    therapyApi.schedule(child.id).then(s => setPlan(s.map(x => ({ therapyTypeId: x.therapyTypeId, therapistId: x.therapistId, startTime: x.startTime, endTime: x.endTime })))).catch(() => {})
  }, [child])
  useEffect(() => {
    const p = plan.find(x => x.therapyTypeId === therapyTypeId)
    if (p) setTherapistId(p.therapistId)
    else if (therapyTypeId && !therapists.find(t => t.id === therapistId && t.therapies.some(x => x.therapyType.id === therapyTypeId))) {
      setTherapistId(therapists.find(t => t.therapies.some(x => x.therapyType.id === therapyTypeId))?.id ?? '')
    }
  }, [therapyTypeId, plan, therapists]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (child && !therapyTypeId && plan[0]) setTherapyTypeId(plan[0].therapyTypeId) }, [plan]) // eslint-disable-line react-hooks/exhaustive-deps

  const body = useMemo(() => ({ date, childId: child?.id, therapyTypeId, therapistId, startTime: startTime || undefined, endTime: endTime || undefined, attendance, note }), [date, child, therapyTypeId, therapistId, startTime, endTime, attendance, note])
  useEffect(() => {
    setPreview(null)
    if (!child || !therapyTypeId || !therapistId) return
    const t = setTimeout(() => therapyApi.preview(body).then(setPreview).catch(() => setPreview(null)), 250)
    return () => clearTimeout(t)
  }, [body, child, therapyTypeId, therapistId])

  const save = async () => {
    if (!child) return toast.error('Choose the child')
    if (!therapyTypeId || !therapistId) return toast.error('Choose therapy and therapist')
    setSaving(true)
    try {
      await therapyApi.createSession(body)
      toast.success('Session saved')
      setChild(null); setTherapyTypeId(''); setTherapistId(''); setStart(''); setEnd(''); setNote(''); setAttendance('PRESENT')
      onSaved()
      searchRef.current?.focus()
    } catch (e) { toast.error(apiError(e, 'Could not save')) }
    finally { setSaving(false) }
  }

  const planTherapist = plan.find(x => x.therapyTypeId === therapyTypeId)
  return (
    <div className="space-y-3 xl:sticky xl:top-4">
      <div className={cn(card, 'p-4 space-y-3')}>
        <h2 className="text-base font-semibold text-zinc-900 dark:text-zinc-50">Add a session (walk-in / extra)</h2>
        <div><label className={labelCls}>Child (search name, ID or phone)</label>
          <ChildSearch value={child} onChange={setChild} branchId={branchId} inputRef={searchRef} /></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className={labelCls}>Therapy type</label>
            <select className={inputCls} value={therapyTypeId} onChange={e => setTherapyTypeId(e.target.value)}>
              <option value="">Choose…</option>{types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select></div>
          <div><label className={labelCls}>Therapist {planTherapist ? '(auto from plan)' : ''}</label>
            <select className={inputCls} value={therapistId} onChange={e => setTherapistId(e.target.value)}>
              <option value="">Choose…</option>{therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select></div>
          <div><label className={labelCls}>In time</label><input type="time" className={inputCls} value={startTime} onChange={e => setStart(e.target.value)} /></div>
          <div><label className={labelCls}>Out time</label><input type="time" className={inputCls} value={endTime} onChange={e => setEnd(e.target.value)} /></div>
        </div>
        <fieldset>
          <legend className={labelCls}>Attendance</legend>
          <div className="grid grid-cols-2 gap-1.5">
            {ADD_ATTENDANCE.map(a => (
              <label key={a} className={cn('flex items-center gap-2 rounded-lg border px-2.5 py-2 text-sm cursor-pointer min-h-[40px]', attendance === a ? 'border-violet-400 bg-violet-50 dark:bg-violet-950/30' : 'border-zinc-200 dark:border-zinc-700')}>
                <input type="radio" name="att" checked={attendance === a} onChange={() => setAttendance(a)} className="accent-violet-600" />
                {a === 'MAKEUP' ? 'Make-up session' : a === 'ABSENT_INFORMED' ? 'Absent – informed' : a === 'ABSENT_NOT_INFORMED' ? 'Absent – not informed' : 'Present'}
              </label>
            ))}
          </div>
        </fieldset>
        <div><label className={labelCls}>Session note (therapist can add later)</label>
          <textarea className={cn(inputCls, 'h-16 py-2')} value={note} onChange={e => setNote(e.target.value)} /></div>
        <button className={cn(btn.primary, 'w-full h-11')} onClick={save} disabled={saving}>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Save session</button>
      </div>

      <div className="rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/20 p-4">
        <h3 className="text-sm font-semibold text-teal-800 dark:text-teal-300">On save, this happens automatically</h3>
        {!preview ? <p className="mt-2 text-xs text-teal-800/80 dark:text-teal-300/80">Choose a child, therapy and therapist to see what changes.</p> : (
          <ol className="mt-2 space-y-1.5 text-sm text-zinc-700 dark:text-zinc-300 list-decimal pl-4">
            <li>{preview.packageBefore == null
              ? (preview.unpaidSession ? <span className="text-rose-600 font-medium">No package left — saved as an unpaid session. Renew or take payment.</span> : <>{child?.name.split(' ')[0]}: no package (one-time)</>)
              : <>{child?.name.split(' ')[0]}&apos;s {preview.therapy} package: <b>{preview.packageBefore} → {preview.packageAfter} sessions left</b></>}</li>
            <li>Added to {child?.name.split(' ')[0]}&apos;s history &amp; attendance</li>
            <li>Counted for {preview.therapist}: {monthLabel(preview.month)} sessions <b>{preview.therapistBefore} → {preview.therapistAfter}</b>{!preview.countsForPay && ' (not paid)'}</li>
            <li>{preview.therapy} total for {monthLabel(preview.month)}: <b>{preview.therapyBefore} → {preview.therapyAfter}</b></li>
            {preview.packageAfter != null && preview.packageAfter <= 3 && <li className="text-rose-600">≤3 left → red dot + WhatsApp reminder ready</li>}
          </ol>
        )}
      </div>
    </div>
  )
}

// ── Group activity ───────────────────────────────────────────────────────────
function GroupModal({ row, date, onClose, onSaved }: { row: TodayRow; date: string; onClose: () => void; onSaved: () => void }) {
  const [present, setPresent] = useState<Record<string, boolean>>(() =>
    Object.fromEntries((row.children ?? []).map(c => [c.child.id, c.session ? c.session.attendance === 'PRESENT' || c.session.attendance === 'MAKEUP' : true])))
  const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    try {
      await therapyApi.markGroup({
        date, groupKey: row.key, therapyTypeId: row.therapyType.id, therapistId: row.therapist.id, startTime: row.startTime, endTime: row.endTime,
        children: (row.children ?? []).map(c => ({ childId: c.child.id, attendance: present[c.child.id] ? 'PRESENT' : 'ABSENT_INFORMED' })),
      })
      toast.success('Group attendance saved'); onSaved()
    } catch (e) { toast.error(apiError(e, 'Could not save')) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={`${row.therapyType.name} · ${row.therapist.name}`}>
      <p className="text-sm text-zinc-500 mb-3">Tick the children who came. Each child present is one session.</p>
      <div className="space-y-1.5 max-h-80 overflow-auto">
        {(row.children ?? []).map(c => (
          <label key={c.child.id} className="flex items-center gap-3 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2.5 cursor-pointer min-h-[44px]">
            <input type="checkbox" className="w-4 h-4 accent-violet-600" checked={!!present[c.child.id]} onChange={e => setPresent(p => ({ ...p, [c.child.id]: e.target.checked }))} />
            <span className="text-sm font-medium">{c.child.name}</span><span className="text-xs text-zinc-500">{c.child.code}</span>
            {c.session && <Pill className="ml-auto" cls={ATTENDANCE_META[c.session.attendance].cls}>{ATTENDANCE_META[c.session.attendance].label}</Pill>}
          </label>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className={btn.outline} onClick={onClose}>Cancel</button>
        <button className={btn.primary} onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} Save ({Object.values(present).filter(Boolean).length} present)</button>
      </div>
    </Modal>
  )
}

// ── Change a marked session ──────────────────────────────────────────────────
function EditSession({ session, onClose, onSaved, canDelete }: { session: Session; onClose: () => void; onSaved: () => void; canDelete: boolean }) {
  const [attendance, setAttendance] = useState<Attendance>(session.attendance)
  const [startTime, setStart] = useState(session.startTime ?? '')
  const [endTime, setEnd] = useState(session.endTime ?? '')
  const [note, setNote] = useState(session.note ?? '')
  const [reason, setReason] = useState('')
  const [saving, setSaving] = useState(false)
  const old = (Date.now() + 19800000 - new Date(session.date).getTime()) / 86400000 > 3
  const save = async () => {
    setSaving(true)
    try { await therapyApi.updateSession(session.id, { attendance, startTime: startTime || null, endTime: endTime || null, note, reason }); toast.success('Session updated'); onSaved() }
    catch (e) { toast.error(apiError(e, 'Could not update')) } finally { setSaving(false) }
  }
  const remove = async () => {
    if (!confirm('Delete this session? It will no longer count anywhere.')) return
    setSaving(true)
    try { await therapyApi.deleteSession(session.id, reason || undefined); toast.success('Session deleted'); onSaved() }
    catch (e) { toast.error(apiError(e, 'Could not delete')) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={`${session.child.name} · ${session.therapyType.name}`}>
      <div className="space-y-3">
        <div><label className={labelCls}>Attendance</label>
          <select className={inputCls} value={attendance} onChange={e => setAttendance(e.target.value as Attendance)}>
            {(Object.keys(ATTENDANCE_META) as Attendance[]).map(a => <option key={a} value={a}>{ATTENDANCE_META[a].label}</option>)}
          </select></div>
        <div className="grid grid-cols-2 gap-2">
          <div><label className={labelCls}>In time</label><input type="time" className={inputCls} value={startTime} onChange={e => setStart(e.target.value)} /></div>
          <div><label className={labelCls}>Out time</label><input type="time" className={inputCls} value={endTime} onChange={e => setEnd(e.target.value)} /></div>
        </div>
        <div><label className={labelCls}>Note</label><textarea className={cn(inputCls, 'h-16 py-2')} value={note} onChange={e => setNote(e.target.value)} /></div>
        <div><label className={labelCls}>Reason {old ? '(required — older than 2 days)' : '(optional)'}</label><input className={inputCls} value={reason} onChange={e => setReason(e.target.value)} /></div>
        <p className="text-xs text-zinc-500">The fee and therapist share saved with this session stay the same.</p>
        <div className="flex justify-between gap-2 pt-1">
          {canDelete ? <button className={btn.danger} onClick={remove} disabled={saving}><RotateCcw className="w-4 h-4" /> Delete</button> : <span />}
          <div className="flex gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button>
            <button className={btn.primary} onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} Save</button></div>
        </div>
      </div>
    </Modal>
  )
}
