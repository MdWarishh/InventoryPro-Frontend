'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { CheckCircle2, MessageCircle, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { PayrollLine, StaffMember, StaffSalary } from '@/types/therapy.types'
import { Empty, Kpi, Modal, PageTitle, PeriodPicker, Skeleton, btn, card, fmtDate, inputCls, inr, labelCls, monthLabel, rupeesInput, td, th, thisMonth, todayIST, useLatest } from '../../_components/ui'
import { useListBranch, useOneBranch } from '../../_components/hooks'
import { MarkPaidModal, PaidPill, RunStatus, monthParam } from '../common'

const ROLES = ['Director', 'Clinic Manager', 'Receptionist', 'Patient Coordinator', 'Housekeeping', 'Office Assistant', 'Other']
const CYCLE = ['', 'PRESENT', 'PAID_LEAVE', 'UNPAID_LEAVE', 'HOLIDAY', 'WEEK_OFF'] as const
const CELL: Record<string, { t: string; cls: string; label: string }> = {
  PRESENT: { t: 'P', cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300', label: 'Present' },
  PAID_LEAVE: { t: 'L', cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300', label: 'Paid leave' },
  UNPAID_LEAVE: { t: 'U', cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300', label: 'Unpaid leave' },
  HOLIDAY: { t: 'H', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300', label: 'Holiday' },
  WEEK_OFF: { t: 'W', cls: 'bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400', label: 'Week off' },
}

export default function StaffSalaryPage() {
  const { hasPermission, isSuperAdmin, isBranchAdmin } = useAuth()
  const branchId = useListBranch()
  const [month, setMonth] = useState(thisMonth())
  useEffect(() => { const m = monthParam(); if (m) setMonth(m) }, [])
  const [d, setD] = useState<StaffSalary | null>(null)
  const [att, setAtt] = useState<Record<string, Record<string, string>>>({})
  const [modal, setModal] = useState<null | { kind: 'add' } | { kind: 'edit' | 'salary' | 'advance' | 'extra' | 'paid' | 'slip'; s: StaffMember; line?: PayrollLine }>(null)
  const admin = isSuperAdmin || isBranchAdmin
  const canEdit = hasPermission('PAYROLL', 'canEdit')

  const latest = useLatest()
  const load = useCallback(() => {
    const ok = latest()
    return Promise.all([therapyApi.staffSalary(month, branchId || undefined), therapyApi.attendance(month, branchId || undefined)])
      .then(([s, a]) => { if (!ok()) return; setD(s); setAtt(Object.fromEntries(a.staff.map(x => [x.id, x.days]))) })
      .catch(e => toast.error(apiError(e, 'Could not load')))
  }, [month, branchId]) // eslint-disable-line react-hooks/exhaustive-deps
  const allowed = hasPermission('PAYROLL', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])

  if (!hasPermission('PAYROLL', 'canView')) return <NoAccess page="Staff Salary" />
  const locked = d?.runStatus === 'SENT'
  const [y, m] = month.split('-').map(Number)
  const days = Array.from({ length: new Date(Date.UTC(y, m, 0)).getUTCDate() }, (_, i) => `${month}-${String(i + 1).padStart(2, '0')}`)
  const today = todayIST()

  const setDay = async (staffId: string, date: string) => {
    if (!canEdit || locked) return
    const cur = att[staffId]?.[date] ?? ''
    const next = CYCLE[(CYCLE.indexOf(cur as typeof CYCLE[number]) + 1) % CYCLE.length]
    setAtt(a => ({ ...a, [staffId]: { ...a[staffId], [date]: next } }))
    try { await therapyApi.setAttendance({ staffId, date, status: next || null }); const ok = latest(); therapyApi.staffSalary(month, branchId || undefined).then(x => { if (ok()) setD(x) }) }
    catch (e) { setAtt(a => ({ ...a, [staffId]: { ...a[staffId], [date]: cur } })); toast.error(apiError(e)) }
  }
  const fillPresent = async (staffId: string) => {
    const todo = days.filter(dt => dt <= today && !att[staffId]?.[dt])
    if (!todo.length) return toast.info('Nothing left to fill')
    try {
      for (let i = 0; i < todo.length; i += 8) await Promise.all(todo.slice(i, i + 8).map(dt => therapyApi.setAttendance({ staffId, date: dt, status: new Date(dt + 'T00:00:00Z').getUTCDay() === 0 ? 'WEEK_OFF' : 'PRESENT' })))
      toast.success(`${todo.length} days filled (Sundays as week off)`); load()
    } catch (e) { toast.error(apiError(e)); load() }
  }
  const lineOf = (id: string) => d?.lines.find(l => l.personId === id)

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb={<><Link href="/dashboard/therapy/salary" className="hover:underline">Staff Salary</Link> › Fixed staff</>} title={`Staff · ${monthLabel(month)}`}>
        {d && <RunStatus status={d.runStatus} />}
        <PeriodPicker month={month} setMonth={setMonth} showYear={false} />
        {admin && <button className={btn.primary} onClick={() => setModal({ kind: 'add' })}><Plus className="w-4 h-4" /> Add staff</button>}
      </PageTitle>

      {!d ? <Skeleton rows={10} /> : <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label="Net salary" value={inr(d.totals.netPaise)} highlight sub={`${d.lines.length} staff`} />
          <Kpi label="Gross salary" value={inr(d.totals.grossPaise)} sub={`${d.workingDays} working days`} />
          <Kpi label="Deductions" value={inr(d.totals.deductionsPaise)} tone="text-rose-600" sub="Unpaid leave + advance cuts" />
          <Kpi label="Incentive & bonus" value={inr(d.totals.additionsPaise)} tone="text-emerald-600" sub={`₹${d.rules.incentivePerAdmissionPaise / 100} per admission`} />
        </div>

        <div className={cn(card, 'overflow-x-auto')}>
          <h3 className="text-sm font-semibold px-4 pt-3 pb-2">Salary breakdown</h3>
          {!d.staff.length ? <Empty text="No staff yet." action={admin ? <button className={btn.primary} onClick={() => setModal({ kind: 'add' })}><Plus className="w-4 h-4" /> Add staff</button> : undefined} /> : (
            <table className="w-full min-w-[980px]">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr>
                <th className={th}>Staff</th><th className={cn(th, 'text-right')}>Salary</th><th className={cn(th, 'text-right')}>P / L / U</th><th className={cn(th, 'text-right')}>Leave cut</th><th className={cn(th, 'text-right')}>Advance</th><th className={cn(th, 'text-right')}>Incentive</th><th className={cn(th, 'text-right')}>Net</th><th className={th}>Status</th><th className={th}></th>
              </tr></thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {d.staff.map(s => {
                  const l = lineOf(s.id); const b = l?.breakdown
                  return (
                    <tr key={s.id} className={cn(s.status !== 'ACTIVE' && 'opacity-60')}>
                      <td className={td}><p className="font-medium">{s.name}</p><p className="text-xs text-zinc-500">{s.role} · {s.branch.name}{s.status !== 'ACTIVE' ? ' · inactive' : ''}</p></td>
                      <td className={cn(td, 'text-right tabular-nums')}>{inr(s.currentSalaryPaise ?? 0)}</td>
                      <td className={cn(td, 'text-right tabular-nums text-xs')}>{b ? `${b.present} / ${b.paidLeave} / ${b.unpaidLeave}` : '—'}{b?.excessPaidLeave ? <span className="block text-rose-600">{b.excessPaidLeave} leave over limit</span> : null}</td>
                      <td className={cn(td, 'text-right tabular-nums')}>{b?.leaveCutPaise ? <span className="text-rose-600">−{inr(b.leaveCutPaise)}</span> : '—'}</td>
                      <td className={cn(td, 'text-right tabular-nums')}>{b?.advanceCutPaise ? <span className="text-rose-600">−{inr(b.advanceCutPaise)}</span> : '—'}</td>
                      <td className={cn(td, 'text-right tabular-nums')}>{b && (b.incentivePaise || b.bonusPaise) ? <span className="text-emerald-600">+{inr(b.incentivePaise + b.bonusPaise)}</span> : '—'}{b?.admissions ? <span className="block text-[11px] text-zinc-500">{b.admissions} admissions</span> : null}</td>
                      <td className={cn(td, 'text-right tabular-nums font-bold')}>{l ? inr(l.netPaise) : '—'}</td>
                      <td className={td}>{l && <PaidPill status={l.status} paidOn={l.paidOn} />}</td>
                      <td className={cn(td, 'whitespace-nowrap')}>
                        <div className="flex gap-1">
                          {l && <button className={cn(btn.outline, 'h-8 px-2 text-xs')} onClick={() => setModal({ kind: 'slip', s, line: l })}>Payslip</button>}
                          {admin && <>
                            <select aria-label="More actions" className="h-8 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs px-1.5" value="" onChange={e => { const k = e.target.value as 'edit'; if (k) setModal({ kind: k, s, line: l }) }}>
                              <option value="">More…</option>
                              {!locked && <option value="extra">Incentive / bonus</option>}
                              <option value="advance">Advances</option>
                              {isSuperAdmin && <option value="salary">Change salary</option>}
                              <option value="edit">Edit details</option>
                            </select>
                            {l && l.status !== 'PAID' && <button className={cn(btn.green, 'h-8 px-2 text-xs')} onClick={() => setModal({ kind: 'paid', s, line: l })}><CheckCircle2 className="w-3.5 h-3.5" /> Paid</button>}
                          </>}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot><tr className="bg-zinc-50 dark:bg-zinc-800/50 font-bold"><td className={td} colSpan={6}>Total</td><td className={cn(td, 'text-right tabular-nums')}>{inr(d.totals.netPaise)}</td><td colSpan={2} /></tr></tfoot>
            </table>
          )}
        </div>

        {d.staff.length > 0 && (
          <div className={cn(card, 'overflow-x-auto')}>
            <div className="flex flex-wrap items-center gap-3 px-4 pt-3 pb-2">
              <h3 className="text-sm font-semibold flex-1">Attendance register {locked && '· locked'}</h3>
              <div className="flex flex-wrap gap-2 text-[11px]">{Object.values(CELL).map(c => <span key={c.t} className="flex items-center gap-1"><span className={cn('w-5 h-5 rounded flex items-center justify-center font-bold', c.cls)}>{c.t}</span>{c.label}</span>)}</div>
            </div>
            <p className="px-4 pb-2 text-xs text-zinc-500">{canEdit && !locked ? 'Tap a day to change it. ' : ''}Paid leave above {d.rules.paidLeavesPerMonth} a month is cut like unpaid leave. One day = salary ÷ {d.rules.perDayDivisor}.</p>
            <table className="text-xs border-separate border-spacing-0.5 mx-3 mb-3">
              <thead><tr><th className="sticky left-0 bg-white dark:bg-zinc-900 text-left pr-2 font-medium text-zinc-500 min-w-[140px]">Staff</th>
                {days.map(dt => { const wd = new Date(dt + 'T00:00:00Z').getUTCDay(); return <th key={dt} className={cn('w-7 font-medium', wd === 0 ? 'text-rose-500' : 'text-zinc-500')}>{Number(dt.slice(8))}</th> })}
                <th /></tr></thead>
              <tbody>
                {d.staff.filter(s => s.status === 'ACTIVE' || Object.keys(att[s.id] ?? {}).length).map(s => (
                  <tr key={s.id}>
                    <td className="sticky left-0 bg-white dark:bg-zinc-900 pr-2 font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-[160px]">{s.name}</td>
                    {days.map(dt => {
                      const v = att[s.id]?.[dt]; const c = v ? CELL[v] : null
                      return <td key={dt}><button onClick={() => setDay(s.id, dt)} disabled={!canEdit || locked} title={`${fmtDate(dt)}: ${c?.label ?? 'not marked'}`}
                        className={cn('w-7 h-7 rounded font-bold transition-colors', c ? c.cls : dt <= today ? 'bg-zinc-50 dark:bg-zinc-800/60 text-zinc-300 hover:bg-zinc-100' : 'bg-transparent text-zinc-200', (!canEdit || locked) && 'cursor-default')}>{c?.t ?? '·'}</button></td>
                    })}
                    <td>{canEdit && !locked && <button className="ml-1 h-7 px-2 rounded text-[11px] font-medium text-violet-700 hover:bg-violet-50 whitespace-nowrap" onClick={() => fillPresent(s.id)}>Fill present</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>}

      {modal?.kind === 'add' && <StaffForm onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal && modal.kind === 'edit' && <StaffForm staff={modal.s} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal && modal.kind === 'salary' && <SalaryModal s={modal.s} month={month} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal && modal.kind === 'advance' && <AdvanceModal s={modal.s} locked={locked} onClose={() => setModal(null)} onSaved={load} />}
      {modal && modal.kind === 'extra' && <ExtraModal s={modal.s} month={month} line={modal.line} perAdmission={d?.rules.incentivePerAdmissionPaise ?? 0} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal && modal.kind === 'paid' && <MarkPaidModal month={month} personType="STAFF" personId={modal.s.id} name={modal.s.name} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal && modal.kind === 'slip' && modal.line && <Payslip s={modal.s} l={modal.line} month={month} onClose={() => setModal(null)} />}
    </div>
  )
}

function StaffForm({ staff, onClose, onSaved }: { staff?: StaffMember; onClose: () => void; onSaved: () => void }) {
  const { branchId, setBranchId, branches, isSuperAdmin } = useOneBranch()
  const [f, setF] = useState({ name: staff?.name ?? '', role: staff?.role ?? 'Receptionist', phone: staff?.phone ?? '', joinedOn: staff?.joinedOn?.slice(0, 10) ?? '', status: staff?.status ?? 'ACTIVE', monthlySalary: '', effectiveFromMonth: thisMonth() })
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const save = async () => {
    setSaving(true)
    try {
      if (staff) await therapyApi.updateStaff(staff.id, { name: f.name, role: f.role, phone: f.phone, joinedOn: f.joinedOn || null, status: f.status })
      else await therapyApi.createStaff({ ...f, joinedOn: f.joinedOn || null, branchId: isSuperAdmin ? branchId : undefined })
      toast.success(staff ? 'Saved' : 'Staff added'); onSaved()
    } catch (e) { toast.error(apiError(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={staff ? `Edit ${staff.name}` : 'Add staff'}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><label className={labelCls}>Name *</label><input className={inputCls} value={f.name} onChange={e => set('name', e.target.value)} autoFocus /></div>
        <div><label className={labelCls}>Role *</label><select className={inputCls} value={f.role} onChange={e => set('role', e.target.value)}>{ROLES.map(r => <option key={r}>{r}</option>)}</select></div>
        <div><label className={labelCls}>Phone</label><input className={inputCls} value={f.phone} onChange={e => set('phone', e.target.value)} inputMode="tel" /></div>
        <div><label className={labelCls}>Joined on</label><input type="date" className={inputCls} value={f.joinedOn} onChange={e => set('joinedOn', e.target.value)} /></div>
        {staff ? <div><label className={labelCls}>Status</label><select className={inputCls} value={f.status} onChange={e => set('status', e.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive (left)</option></select></div>
          : isSuperAdmin ? <div><label className={labelCls}>Branch</label><select className={inputCls} value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div> : <div />}
        {!staff && <><div><label className={labelCls}>Monthly salary (₹) *</label><input inputMode="decimal" className={inputCls} value={f.monthlySalary} onChange={e => set('monthlySalary', e.target.value)} /></div>
          <div><label className={labelCls}>From month</label><input type="month" className={inputCls} value={f.effectiveFromMonth} onChange={e => set('effectiveFromMonth', e.target.value)} /></div></>}
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={saving} onClick={save}>{staff ? 'Save' : 'Add staff'}</button></div>
    </Modal>
  )
}

function SalaryModal({ s, month, onClose, onSaved }: { s: StaffMember; month: string; onClose: () => void; onSaved: () => void }) {
  const [amount, setAmount] = useState(rupeesInput(s.currentSalaryPaise)); const [from, setFrom] = useState(month < thisMonth() ? thisMonth() : month); const [note, setNote] = useState('')
  const save = async () => { try { await therapyApi.changeSalary(s.id, { monthlySalary: amount, effectiveFromMonth: from, note }); toast.success('Salary changed'); onSaved() } catch (e) { toast.error(apiError(e)) } }
  return (
    <Modal open onClose={onClose} title={`Change salary · ${s.name}`}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>New monthly salary (₹)</label><input inputMode="decimal" className={inputCls} value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></div>
        <div><label className={labelCls}>From month</label><input type="month" className={inputCls} value={from} onChange={e => setFrom(e.target.value)} /></div>
        <div className="col-span-2"><label className={labelCls}>Note</label><input className={inputCls} value={note} onChange={e => setNote(e.target.value)} /></div>
      </div>
      <ul className="mt-3 text-xs text-zinc-500 space-y-0.5">{s.salaries.map(x => <li key={x.id}>{inr(x.monthlySalaryPaise, { decimals: 'auto' })} from {monthLabel(x.effectiveFromMonth)}{x.note ? ` · ${x.note}` : ''}</li>)}</ul>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} onClick={save}>Save</button></div>
    </Modal>
  )
}

function AdvanceModal({ s, locked, onClose, onSaved }: { s: StaffMember; locked: boolean; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ amount: '', monthlyRecovery: '', givenOn: todayIST(), note: '' })
  const [list, setList] = useState(s.advances)
  const add = async () => { try { await therapyApi.addAdvance(s.id, f); toast.success('Advance added'); onSaved(); onClose() } catch (e) { toast.error(apiError(e)) } }
  const del = async (id: string) => { if (!confirm('Delete this advance?')) return; try { await therapyApi.deleteAdvance(id); setList(l => l.filter(a => a.id !== id)); onSaved() } catch (e) { toast.error(apiError(e)) } }
  return (
    <Modal open onClose={onClose} title={`Advances · ${s.name}`}>
      {list.length > 0 && <ul className="mb-4 space-y-1.5">{list.map(a => (
        <li key={a.id} className="flex items-center gap-2 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-sm">
          <div className="flex-1"><p className="font-medium">{inr(a.amountPaise, { decimals: 'auto' })} on {fmtDate(a.givenOn)}</p>
            <p className="text-xs text-zinc-500">{inr(a.monthlyRecoveryPaise, { decimals: 'auto' })} / month{a.instalments ? ` · ${a.instalments} months` : ''}{a.cut ? ` · this month ${inr(a.cut)} (${a.instalment} of ${a.instalments})` : ''}{a.remainingAfter != null ? ` · left ${inr(a.remainingAfter)}` : ''}</p></div>
          <button aria-label="Delete advance" onClick={() => del(a.id)} className="text-zinc-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button>
        </li>))}</ul>}
      {!locked && <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>Advance (₹)</label><input inputMode="decimal" className={inputCls} value={f.amount} onChange={e => setF({ ...f, amount: e.target.value })} /></div>
        <div><label className={labelCls}>Cut per month (₹)</label><input inputMode="decimal" className={inputCls} value={f.monthlyRecovery} onChange={e => setF({ ...f, monthlyRecovery: e.target.value })} /></div>
        <div><label className={labelCls}>Given on</label><input type="date" className={inputCls} value={f.givenOn} onChange={e => setF({ ...f, givenOn: e.target.value })} /></div>
        <div><label className={labelCls}>Note</label><input className={inputCls} value={f.note} onChange={e => setF({ ...f, note: e.target.value })} /></div>
      </div>}
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Close</button>{!locked && <button className={btn.primary} onClick={add}><Plus className="w-4 h-4" /> Add advance</button>}</div>
    </Modal>
  )
}

function ExtraModal({ s, month, line, perAdmission, onClose, onSaved }: { s: StaffMember; month: string; line?: PayrollLine; perAdmission: number; onClose: () => void; onSaved: () => void }) {
  const [admissions, setAdm] = useState(String(line?.breakdown.admissions ?? 0)); const [bonus, setBonus] = useState(rupeesInput(line?.breakdown.bonusPaise ?? 0)); const [note, setNote] = useState('')
  const save = async () => { try { await therapyApi.setExtra({ staffId: s.id, month, admissions: Number(admissions || 0), bonus: bonus || 0, note }); toast.success('Saved'); onSaved() } catch (e) { toast.error(apiError(e)) } }
  return (
    <Modal open onClose={onClose} title={`Incentive & bonus · ${s.name} · ${monthLabel(month)}`}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>New admissions</label><input type="number" min={0} className={inputCls} value={admissions} onChange={e => setAdm(e.target.value)} autoFocus /></div>
        <div><label className={labelCls}>Bonus (₹)</label><input inputMode="decimal" className={inputCls} value={bonus} onChange={e => setBonus(e.target.value)} /></div>
        <p className="col-span-2 text-xs text-zinc-500">Incentive = {admissions || 0} × {inr(perAdmission)} = {inr((Number(admissions) || 0) * perAdmission)}</p>
        <div className="col-span-2"><label className={labelCls}>Note</label><input className={inputCls} value={note} onChange={e => setNote(e.target.value)} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} onClick={save}>Save</button></div>
    </Modal>
  )
}

function Payslip({ s, l, month, onClose }: { s: StaffMember; l: PayrollLine; month: string; onClose: () => void }) {
  const b = l.breakdown
  const rows: [string, number][] = [
    ['Monthly salary', b.salaryPaise],
    ...(b.leaveCutPaise ? [[`Leave cut (${b.unpaidDays} days × ${inr(b.perDayPaise)})`, -b.leaveCutPaise] as [string, number]] : []),
    ...(b.advanceCutPaise ? [['Advance cut', -b.advanceCutPaise] as [string, number]] : []),
    ...(b.incentivePaise ? [[`Incentive (${b.admissions} admissions)`, b.incentivePaise] as [string, number]] : []),
    ...(b.bonusPaise ? [['Bonus', b.bonusPaise] as [string, number]] : []),
    ...(b.adjustmentsPaise ? [['Adjustment', b.adjustmentsPaise] as [string, number]] : []),
  ]
  const text = [`*Payslip · ${monthLabel(month)}*`, `${s.name} (${s.role})`, '', ...rows.map(([k, v]) => `${k}: ${inr(v)}`), '', `*Net salary: ${inr(l.netPaise)}*`, `Present ${b.present} · Paid leave ${b.paidLeave} · Unpaid leave ${b.unpaidLeave}`].join('\n')
  const phone = (s.phone ?? '').replace(/\D/g, '')
  const wa = phone.length >= 10 ? `https://wa.me/${phone.length === 10 ? '91' + phone : phone}?text=${encodeURIComponent(text)}` : null
  return (
    <Modal open onClose={onClose} title={`Payslip · ${s.name}`}>
      <div className="rounded-xl border border-zinc-200 dark:border-zinc-700 p-4 print:border-0">
        <p className="text-xs text-zinc-500">{monthLabel(month)} · {s.role} · {s.branch.name}</p>
        <dl className="mt-2 space-y-1 text-sm">{rows.map(([k, v]) => <div key={k} className="flex justify-between"><dt>{k}</dt><dd className={cn('tabular-nums', v < 0 && 'text-rose-600')}>{inr(v)}</dd></div>)}
          <div className="flex justify-between border-t border-zinc-200 dark:border-zinc-700 pt-1.5 font-bold"><dt>Net salary</dt><dd className="tabular-nums">{inr(l.netPaise)}</dd></div></dl>
        <p className="mt-2 text-xs text-zinc-500">Present {b.present} · Paid leave {b.paidLeave} · Unpaid leave {b.unpaidLeave}</p>
      </div>
      <div className="mt-4 flex justify-end gap-2">
        <button className={btn.outline} onClick={() => { navigator.clipboard.writeText(text); toast.success('Copied') }}>Copy</button>
        {wa ? <a className={btn.green} href={wa} target="_blank" rel="noopener noreferrer"><MessageCircle className="w-4 h-4" /> Send on WhatsApp</a> : <span className="text-xs text-rose-600 self-center">Add a phone number to send on WhatsApp</span>}
      </div>
    </Modal>
  )
}

