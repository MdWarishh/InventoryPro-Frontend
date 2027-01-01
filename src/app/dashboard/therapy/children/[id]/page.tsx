'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { CalendarClock, MessageCircle, Pencil, Plus, Printer, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { ChildProfile, Goal, TherapyPackage } from '@/types/therapy.types'
import {
  ATTENDANCE_META, Bars, CHILD_STATUS, Empty, GOAL_META, Kpi, Modal, PageTitle, Pill, Progress, Skeleton, WEEKDAYS,
  ageOf, btn, card, fmtDate, fmtShort, inputCls, inr, labelCls, monthShort, td, th, todayIST, initials,
} from '../../_components/ui'
import { ChildForm, PackageForm, PaymentForm, ScheduleEditor, WhatsAppModal } from '../../_components/modals'

export default function ChildProfilePage() {
  const { id } = useParams<{ id: string }>()
  const { hasPermission } = useAuth()
  const [p, setP] = useState<ChildProfile | null>(null)
  const [err, setErr] = useState('')
  const [modal, setModal] = useState<null | { kind: 'edit' | 'schedule' | 'package' | 'goal' | 'note' } | { kind: 'renew' | 'pay' | 'wa'; pkg?: TherapyPackage }>(null)
  const [showAll, setShowAll] = useState(false)
  const canPkg = hasPermission('THERAPY_PACKAGES', 'canCreate')
  const canEdit = hasPermission('CHILDREN', 'canEdit')

  const load = useCallback(() => therapyApi.childProfile(id).then(setP).catch(e => setErr(apiError(e, 'Could not load the child'))), [id])
  const allowed = hasPermission('CHILDREN', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])

  if (!hasPermission('CHILDREN', 'canView')) return <NoAccess page="Children" />
  if (err) return <div className="p-6"><Empty text={err} action={<Link className={btn.outline} href="/dashboard/therapy/children">Back to children</Link>} /></div>
  if (!p) return <div className="p-6"><Skeleton rows={10} /></div>
  const c = p.child
  const done = () => { setModal(null); load() }
  const age = ageOf(c.dob)
  const sessions = showAll ? p.sessions : p.sessions.slice(0, 15)
  const planned = p.schedule.map(s => `${WEEKDAYS[s.weekday]} ${s.startTime}`).join(', ')
  const main = p.packages.find(x => x.status !== 'CANCELLED' && x.state !== 'FINISHED') ?? p.packages[0]

  return (
    <div className="p-4 sm:p-6 space-y-4 print:p-0">
      <PageTitle crumb={<><Link href="/dashboard/therapy/children" className="hover:underline">Children</Link> › {c.name}</>} title={c.name}>
        <button className={cn(btn.outline, 'print:hidden')} onClick={() => window.print()}><Printer className="w-4 h-4" /> Progress report</button>
        {canEdit && <button className={cn(btn.outline, 'print:hidden')} onClick={() => setModal({ kind: 'schedule' })}><CalendarClock className="w-4 h-4" /> Weekly plan</button>}
        {canEdit && <button className={cn(btn.outline, 'print:hidden')} onClick={() => setModal({ kind: 'edit' })}><Pencil className="w-4 h-4" /> Edit</button>}
        {canPkg && main && <button className={cn(btn.green, 'print:hidden')} onClick={() => setModal({ kind: 'wa', pkg: main })}><MessageCircle className="w-4 h-4" /> WhatsApp parent</button>}
      </PageTitle>

      <div className={cn(card, 'p-4 flex flex-col md:flex-row gap-4 md:items-center')}>
        <div className="h-14 w-14 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 flex items-center justify-center text-lg font-bold shrink-0">{initials(c.name)}</div>
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-50">{c.name}</h2>
            <Pill cls="bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">{c.code}</Pill>
            <Pill>{CHILD_STATUS[c.status]}</Pill>
          </div>
          <p className="text-sm text-zinc-500 mt-0.5">
            {[age != null ? `${age} yrs` : null, c.gender, c.parentName ? `${c.parentRelation ? c.parentRelation[0].toUpperCase() + c.parentRelation.slice(1) + ': ' : 'Parent: '}${c.parentName}` : null, c.phone, c.branch?.name].filter(Boolean).join(' · ')}
          </p>
          <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-0.5">
            {c.mainConcern && <>Concern: {c.mainConcern} · </>}Joined {fmtDate(c.joinedOn)}{c.referredBy && <> · Referred by {c.referredBy}</>}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label={`Sessions this month (${monthShort(p.month)})`} value={p.kpis.sessionsMonth} highlight />
        <Kpi label={`Sessions this year (${p.year})`} value={p.kpis.sessionsYear} />
        <Kpi label="Attendance" value={p.kpis.attendancePercent == null ? '—' : `${p.kpis.attendancePercent}%`} sub="Present ÷ (present + absent)" />
        <Kpi label="Amount due" value={inr(p.kpis.amountDuePaise, { decimals: 'auto' })} tone={p.kpis.amountDuePaise ? 'text-rose-600' : undefined} danger={p.kpis.amountDuePaise > 0} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_400px] gap-4 items-start">
        <div className="space-y-4 min-w-0">
          <div className={cn(card, 'p-4')}>
            <h3 className="text-sm font-semibold mb-3">Sessions per month · last 12 months</h3>
            <Bars data={p.perMonth.map(m => ({ label: monthShort(m.month), value: m.sessions }))} highlight={p.perMonth.findIndex(m => m.month === p.month)} />
          </div>

          <div className={cn(card, 'overflow-x-auto')}>
            <div className="flex items-center justify-between px-4 pt-3 pb-2"><h3 className="text-sm font-semibold">Session history</h3><span className="text-xs text-zinc-500">{p.sessions.length} sessions</span></div>
            {!p.sessions.length ? <Empty text="No sessions yet." /> : (
              <table className="w-full min-w-[640px]">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Date</th><th className={th}>Therapy</th><th className={th}>Therapist</th><th className={th}>Attendance</th><th className={th}>Note</th></tr></thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {sessions.map(s => (
                    <tr key={s.id}>
                      <td className={cn(td, 'whitespace-nowrap')}>{fmtDate(s.date)}{s.startTime && <span className="text-xs text-zinc-500"> · {s.startTime}</span>}</td>
                      <td className={td}>{s.therapyType.name}{s.unpaidSession && <p className="text-[11px] text-rose-600">Unpaid</p>}</td>
                      <td className={td}>{s.therapist.name}</td>
                      <td className={td}><Pill cls={ATTENDANCE_META[s.attendance].cls}>{ATTENDANCE_META[s.attendance].label}</Pill></td>
                      <td className={cn(td, 'max-w-[260px] text-zinc-500')}>{s.note ?? ''}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {p.sessions.length > 15 && <div className="p-3 text-center print:hidden"><button className={btn.outline} onClick={() => setShowAll(v => !v)}>{showAll ? 'Show less' : `Show all ${p.sessions.length}`}</button></div>}
          </div>

          <Timeline p={p} canEdit={canEdit} onAdd={kind => setModal({ kind })} onChanged={load} />
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between"><h3 className="text-sm font-semibold">Packages</h3>
            {canPkg && <button className={cn(btn.outline, 'h-8 print:hidden')} onClick={() => setModal({ kind: 'package' })}><Plus className="w-4 h-4" /> New package</button>}</div>
          {!p.packages.length && <div className={card}><Empty text="No package yet." /></div>}
          {p.packages.map(pk => <PackageCard key={pk.id} pk={pk} renewed={p.packages.some(o => o.renewedFromId === pk.id)} canPkg={canPkg} onRenew={() => setModal({ kind: 'renew', pkg: pk })} onPay={() => setModal({ kind: 'pay', pkg: pk })} onWa={() => setModal({ kind: 'wa', pkg: pk })} />)}
          <div className={cn(card, 'p-4')}>
            <h3 className="text-sm font-semibold mb-2">Weekly plan</h3>
            {p.schedule.length ? <ul className="space-y-1 text-sm">{p.schedule.map(s => <li key={s.id} className="flex gap-2"><span className="w-10 font-medium">{WEEKDAYS[s.weekday]}</span><span className="tabular-nums">{s.startTime}</span><span className="text-zinc-500">{s.therapyType.name} · {s.therapist.name}</span></li>)}</ul>
              : <p className="text-sm text-zinc-500">No plan yet{canEdit ? ' — add one so the child shows up in Today\u2019s Sessions.' : '.'}</p>}
            {planned && <p className="sr-only">{planned}</p>}
          </div>
          {p.reminders.length > 0 && (
            <div className={cn(card, 'p-4')}>
              <h3 className="text-sm font-semibold mb-2">WhatsApp reminders sent</h3>
              <ul className="space-y-1 text-sm text-zinc-600 dark:text-zinc-400">{p.reminders.slice(0, 6).map(r => <li key={r.id}>{fmtShort(r.sentAt)} · {r.template.replace(/_/g, ' ').toLowerCase()}</li>)}</ul>
            </div>
          )}
        </div>
      </div>

      {modal?.kind === 'edit' && <ChildForm child={c} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'schedule' && <ScheduleEditor childId={c.id} branchId={c.branchId} onClose={() => setModal(null)} onChanged={load} />}
      {modal?.kind === 'package' && <PackageForm child={c} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'renew' && 'pkg' in modal && <PackageForm child={c} renewOf={modal.pkg} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'pay' && 'pkg' in modal && <PaymentForm childId={c.id} childName={c.name} packages={p.packages} packageId={modal.pkg?.id} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'wa' && 'pkg' in modal && <WhatsAppModal packageId={modal.pkg?.id} childId={c.id} onClose={() => setModal(null)} onSent={load} />}
      {modal?.kind === 'goal' && <GoalForm childId={c.id} onClose={() => setModal(null)} onSaved={done} />}
      {modal?.kind === 'note' && <NoteForm childId={c.id} onClose={() => setModal(null)} onSaved={done} />}
    </div>
  )
}

function PackageCard({ pk, renewed, canPkg, onRenew, onPay, onWa }: { pk: TherapyPackage; renewed: boolean; canPkg: boolean; onRenew: () => void; onPay: () => void; onWa: () => void }) {
  const danger = (pk.state === 'ENDING' || pk.state === 'FINISHED') && !renewed
  return (
    <div className={cn(card, 'p-4 space-y-2.5', danger && 'border-rose-200 dark:border-rose-900', pk.status === 'CANCELLED' && 'opacity-60')}>
      <div className="flex items-start justify-between gap-2">
        <div><p className="text-sm font-semibold">{pk.therapyType.name} · {pk.totalSessions} sessions</p>
          <p className="text-xs text-zinc-500">Started {fmtDate(pk.startDate)}{pk.therapist ? ` · ${pk.therapist.name}` : ''}</p></div>
        {pk.status === 'CANCELLED' ? <Pill>Cancelled</Pill> : pk.state === 'FINISHED' && renewed ? <Pill>Renewed</Pill> : pk.state === 'FINISHED' ? <Pill cls="bg-rose-600 text-white">Finished</Pill> : pk.state === 'ENDING' ? <Pill cls="bg-rose-100 text-rose-700">Ending soon</Pill> : <Pill cls="bg-emerald-100 text-emerald-700">Active</Pill>}
      </div>
      <Progress used={pk.used} total={pk.totalSessions} danger={danger} />
      <div className="flex justify-between text-sm"><span>{pk.used} used</span><span className={cn('font-semibold', danger && 'text-rose-600')}>{pk.left} left</span></div>
      <div className="grid grid-cols-3 gap-2 text-center rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-2">
        <div><p className="text-[11px] text-zinc-500">Amount</p><p className="text-sm font-semibold tabular-nums">{inr(pk.amountTotalPaise, { decimals: 'auto' })}</p></div>
        <div><p className="text-[11px] text-zinc-500">Paid</p><p className="text-sm font-semibold tabular-nums text-emerald-600">{inr(pk.amountPaidPaise, { decimals: 'auto' })}</p></div>
        <div><p className="text-[11px] text-zinc-500">Due</p><p className={cn('text-sm font-semibold tabular-nums', pk.amountDuePaise && 'text-rose-600')}>{inr(pk.amountDuePaise, { decimals: 'auto' })}</p></div>
      </div>
      {pk.schedule && <p className="text-xs text-zinc-500">{pk.schedule}{pk.estimatedEnd ? ` · est. end ${fmtShort(pk.estimatedEnd)}` : ''}</p>}
      {pk.lastReminder && <p className="text-xs text-zinc-500">Reminder sent {fmtShort(pk.lastReminder.sentAt)}</p>}
      {canPkg && pk.status !== 'CANCELLED' && (
        <div className="flex flex-wrap gap-1.5 pt-1 print:hidden">
          {danger && !renewed && <button className={cn(btn.primary, 'h-8 text-xs')} onClick={onRenew}>Renew</button>}
          {pk.amountDuePaise > 0 && <button className={cn(btn.outline, 'h-8 text-xs')} onClick={onPay}>Record payment</button>}
          {((danger && !renewed) || pk.amountDuePaise > 0) && <button className={cn(btn.outline, 'h-8 text-xs text-emerald-700')} onClick={onWa}><MessageCircle className="w-3.5 h-3.5" /> Reminder</button>}
        </div>
      )}
    </div>
  )
}

function Timeline({ p, canEdit, onAdd, onChanged }: { p: ChildProfile; canEdit: boolean; onAdd: (k: 'goal' | 'note') => void; onChanged: () => void }) {
  const items = [
    ...p.goals.map(g => ({ kind: 'goal' as const, date: g.achievedOn ?? g.createdAt, g })),
    ...p.notes.map(n => ({ kind: 'note' as const, date: n.date, n })),
  ].sort((a, b) => a.date.localeCompare(b.date))
  const setGoal = async (g: Goal, status: Goal['status'], progressPercent?: number) => {
    try { await therapyApi.updateGoal(g.id, { status, ...(progressPercent != null ? { progressPercent } : {}) }); onChanged() } catch (e) { toast.error(apiError(e)) }
  }
  const delNote = async (id: string) => { if (!confirm('Delete this note?')) return; try { await therapyApi.deleteNote(id); onChanged() } catch (e) { toast.error(apiError(e)) } }
  return (
    <div className={cn(card, 'p-4')}>
      <div className="flex items-center justify-between mb-3"><h3 className="text-sm font-semibold">Goals &amp; progress</h3>
        {canEdit && <div className="flex gap-1.5 print:hidden"><button className={cn(btn.outline, 'h-8 text-xs')} onClick={() => onAdd('goal')}><Plus className="w-3.5 h-3.5" /> Goal</button>
          <button className={cn(btn.outline, 'h-8 text-xs')} onClick={() => onAdd('note')}><Plus className="w-3.5 h-3.5" /> Note / assessment</button></div>}</div>
      {!items.length ? <p className="text-sm text-zinc-500">No goals or notes yet.</p> : (
        <ol className="relative border-l border-zinc-200 dark:border-zinc-700 ml-2 space-y-4">
          {items.map(it => (
            <li key={it.kind + (it.kind === 'goal' ? it.g.id : it.n.id)} className="ml-4">
              <span className={cn('absolute -left-[5px] mt-1.5 h-2.5 w-2.5 rounded-full', it.kind === 'goal' ? (it.g.status === 'ACHIEVED' ? 'bg-emerald-500' : 'bg-violet-500') : 'bg-sky-500')} />
              <p className="text-xs text-zinc-500">{fmtDate(it.date)}</p>
              {it.kind === 'goal' ? (
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-medium">{it.g.title}</p>
                  <Pill cls={GOAL_META[it.g.status].cls}>{GOAL_META[it.g.status].label}{it.g.status === 'IN_PROGRESS' ? ` · ${it.g.progressPercent}%` : ''}</Pill>
                  {canEdit && it.g.status !== 'ACHIEVED' && it.g.status !== 'DROPPED' && (
                    <span className="flex gap-1 print:hidden">
                      {it.g.status === 'NOT_STARTED' && <button className="text-xs text-violet-600 hover:underline" onClick={() => setGoal(it.g, 'IN_PROGRESS', 10)}>Start</button>}
                      {it.g.status === 'IN_PROGRESS' && <select aria-label="Progress" className="h-7 text-xs rounded border border-zinc-200 dark:border-zinc-700 bg-transparent" value={it.g.progressPercent} onChange={e => setGoal(it.g, 'IN_PROGRESS', Number(e.target.value))}>{[10, 25, 40, 50, 60, 75, 90].map(v => <option key={v} value={v}>{v}%</option>)}</select>}
                      <button className="text-xs text-emerald-600 hover:underline" onClick={() => setGoal(it.g, 'ACHIEVED')}>Achieved</button>
                    </span>
                  )}
                </div>
              ) : (
                <div className="flex items-start gap-2">
                  <div className="flex-1"><p className="text-sm font-medium">{it.n.title} <span className="text-xs font-normal text-zinc-500">· {it.n.type.replace('_', ' ').toLowerCase()}</span></p>
                    {it.n.summary && <p className="text-sm text-zinc-600 dark:text-zinc-400 whitespace-pre-line">{it.n.summary}</p>}</div>
                  {canEdit && <button onClick={() => delNote(it.n.id)} aria-label="Delete note" className="text-zinc-400 hover:text-rose-600 print:hidden"><Trash2 className="w-4 h-4" /></button>}
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}

function GoalForm({ childId, onClose, onSaved }: { childId: string; onClose: () => void; onSaved: () => void }) {
  const [title, setTitle] = useState(''); const [targetDate, setTarget] = useState(''); const [saving, setSaving] = useState(false)
  const save = async () => { setSaving(true); try { await therapyApi.addGoal(childId, { title, targetDate: targetDate || null }); toast.success('Goal added'); onSaved() } catch (e) { toast.error(apiError(e)) } finally { setSaving(false) } }
  return (
    <Modal open onClose={onClose} title="Add goal">
      <div className="space-y-3"><div><label className={labelCls}>Goal</label><input className={inputCls} value={title} onChange={e => setTitle(e.target.value)} placeholder="Says 2-word sentences" autoFocus /></div>
        <div><label className={labelCls}>Target date (optional)</label><input type="date" className={inputCls} value={targetDate} onChange={e => setTarget(e.target.value)} /></div></div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={saving} onClick={save}>Add goal</button></div>
    </Modal>
  )
}

function NoteForm({ childId, onClose, onSaved }: { childId: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ type: 'NOTE', date: todayIST(), title: '', summary: '' }); const [saving, setSaving] = useState(false)
  const save = async () => { setSaving(true); try { await therapyApi.addNote(childId, f); toast.success('Saved'); onSaved() } catch (e) { toast.error(apiError(e)) } finally { setSaving(false) } }
  return (
    <Modal open onClose={onClose} title="Add note / assessment">
      <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>Type</label><select className={inputCls} value={f.type} onChange={e => setF({ ...f, type: e.target.value })}><option value="NOTE">Note</option><option value="ASSESSMENT">Assessment</option><option value="REASSESSMENT">Re-assessment</option><option value="PROGRESS_REPORT">Progress report</option></select></div>
        <div><label className={labelCls}>Date</label><input type="date" className={inputCls} value={f.date} onChange={e => setF({ ...f, date: e.target.value })} /></div>
        <div className="col-span-2"><label className={labelCls}>Title</label><input className={inputCls} value={f.title} onChange={e => setF({ ...f, title: e.target.value })} autoFocus /></div>
        <div className="col-span-2"><label className={labelCls}>Summary</label><textarea className={cn(inputCls, 'h-24 py-2')} value={f.summary} onChange={e => setF({ ...f, summary: e.target.value })} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={saving} onClick={save}>Save</button></div>
    </Modal>
  )
}
