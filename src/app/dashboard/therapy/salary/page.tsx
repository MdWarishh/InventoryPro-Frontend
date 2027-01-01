'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Download, Send, Undo2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { PayrollDashboard } from '@/types/therapy.types'
import { Empty, Kpi, Modal, PageTitle, PeriodPicker, Skeleton, btn, card, downloadXlsx, inputCls, inr, labelCls, modelText, monthLabel, monthShort, td, th, thisMonth, usePeriod, useLatest } from '../_components/ui'
import { useListBranch } from '../_components/hooks'
import { PaidPill, RunStatus } from './common'

export default function SalaryDashboard() {
  const { hasPermission, isSuperAdmin } = useAuth()
  const branchId = useListBranch()
  const { month, setMonth } = usePeriod('salary')
  const [d, setD] = useState<PayrollDashboard | null>(null)
  const [confirm, setConfirm] = useState<'send' | 'undo' | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [clinic, setClinic] = useState<PayrollDashboard | null>(null)
  useEffect(() => { if (confirm === 'send') { setClinic(null); therapyApi.payroll(month).then(setClinic).catch(e => toast.error(apiError(e))) } }, [confirm, month])
  const latest = useLatest()
  const load = useCallback(() => { const ok = latest(); return therapyApi.payroll(month, branchId || undefined).then(x => { if (ok()) setD(x) }).catch(e => toast.error(apiError(e, 'Could not load'))) }, [month, branchId]) // eslint-disable-line react-hooks/exhaustive-deps
  const allowed = hasPermission('PAYROLL', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])

  if (!hasPermission('PAYROLL', 'canView')) return <NoAccess page="Staff Salary" />
  const over = month < thisMonth()
  const send = async () => {
    setBusy(true)
    try {
      if (confirm === 'send') { await therapyApi.sendToExpenses(month); toast.success(`${monthLabel(month)} salaries sent to Expenses. The month is locked.`) }
      else { await therapyApi.undoSend(month, reason); toast.success('Send undone. The month is open again.') }
      setConfirm(null); setReason(''); load()
    } catch (e) { toast.error(apiError(e)) } finally { setBusy(false) }
  }
  const exportXlsx = () => d && downloadXlsx(`Salaries-${month}.xlsx`, [
    { name: 'Therapists', rows: [['Therapist', 'Pay', 'Paid sessions', 'Net ₹', 'Status'], ...d.therapists.map(l => [l.name, modelText(l), l.breakdown.paidSessions ?? 0, l.netPaise / 100, l.status]), ['Total', '', '', d.therapistsPaise / 100, '']] },
    { name: 'Staff', rows: [['Staff', 'Role', 'Salary ₹', 'Deductions ₹', 'Additions ₹', 'Net ₹', 'Status'], ...d.staff.map(l => [l.name, l.role ?? '', l.grossPaise / 100, l.deductionsPaise / 100, l.additionsPaise / 100, l.netPaise / 100, l.status]), ['Total', '', '', '', '', d.staffPaise / 100, '']] },
  ])
  const max = Math.max(1, ...(d?.series ?? []).map(s => s.therapistsPaise + s.staffPaise))
  const diff = d?.previous ? d.totalPaise - d.previous.totalPaise : null

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb="Therapy" title={`Staff Salary · ${monthLabel(month)}`}>
        {d && <RunStatus status={d.status} />}
        <PeriodPicker month={month} setMonth={setMonth} showYear={false} />
        <button className={btn.outline} onClick={exportXlsx} disabled={!d}><Download className="w-4 h-4" /> Excel</button>
        {isSuperAdmin && d?.status !== 'SENT' && <button className={btn.primary} disabled={!d || !over} title={over ? undefined : 'A month can be sent once it is over'} onClick={() => setConfirm('send')}><Send className="w-4 h-4" /> Send to Expenses</button>}
        {isSuperAdmin && d?.status === 'SENT' && <button className={btn.danger} onClick={() => setConfirm('undo')}><Undo2 className="w-4 h-4" /> Undo send</button>}
      </PageTitle>

      {!d ? <Skeleton rows={10} /> : <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label={`Total salary · ${monthShort(month)}`} value={inr(d.totalPaise)} highlight sub={diff != null ? `${diff >= 0 ? '▲' : '▼'} ${inr(Math.abs(diff))} vs ${monthShort(d.previous!.month)}` : undefined} />
          <Kpi label={`Therapists (${d.therapists.length})`} value={inr(d.therapistsPaise)} sub={`${d.paidSessions} paid sessions`} />
          <Kpi label={`Staff (${d.staff.length})`} value={inr(d.staffPaise)} sub="Fixed salaries" />
          <Kpi label="Paid / pending" value={inr(d.paidPaise)} sub={`${inr(d.pendingPaise)} pending · ${d.pendingCount} people`} tone="text-emerald-600" />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr_340px] gap-4 items-start">
          <div className={cn(card, 'p-4')}>
            <div className="flex items-baseline justify-between mb-3"><h3 className="text-sm font-semibold">Salary by month</h3>
              <p className="text-xs text-zinc-500">Year so far: {inr(d.yearSoFar.therapistsPaise + d.yearSoFar.staffPaise)} <span className="inline-block w-2 h-2 rounded-sm bg-violet-600 ml-2" /> Therapists <span className="inline-block w-2 h-2 rounded-sm bg-violet-200 ml-2" /> Staff</p></div>
            {!d.series.length ? <p className="text-sm text-zinc-500">No salaries yet.</p> : (
              <div className="flex items-end gap-2 h-40">
                {d.series.map(s => (
                  <div key={s.month} className="flex-1 flex flex-col items-center justify-end h-full gap-1 min-w-0" title={`${monthLabel(s.month)}: ${inr(s.therapistsPaise + s.staffPaise)}`}>
                    <span className="text-[10px] text-zinc-500 tabular-nums">{Math.round((s.therapistsPaise + s.staffPaise) / 100000)}k</span>
                    <div className="w-full flex flex-col rounded-t-md overflow-hidden" style={{ height: `${((s.therapistsPaise + s.staffPaise) / max) * 110}px` }}>
                      <div className={cn(s.month === month ? 'bg-violet-300' : 'bg-violet-200 dark:bg-violet-900/60')} style={{ flex: s.staffPaise }} />
                      <div className={cn(s.month === month ? 'bg-violet-700' : 'bg-violet-500')} style={{ flex: s.therapistsPaise }} />
                    </div>
                    <span className="text-[10px] text-zinc-500">{monthShort(s.month)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
          <div className="rounded-2xl border border-teal-200 dark:border-teal-900 bg-teal-50/60 dark:bg-teal-950/20 p-4">
            <h3 className="text-sm font-semibold text-teal-800 dark:text-teal-300">What the clinic keeps (percentage therapists)</h3>
            <dl className="mt-2 space-y-1 text-sm">
              <div className="flex justify-between"><dt>Billed ({d.clinicKeeps.sessions} sessions)</dt><dd className="tabular-nums font-medium">{inr(d.clinicKeeps.billedPaise)}</dd></div>
              <div className="flex justify-between"><dt>Paid to therapists</dt><dd className="tabular-nums">− {inr(d.clinicKeeps.paidPaise)}</dd></div>
              <div className="flex justify-between border-t border-teal-200 dark:border-teal-900 pt-1 font-semibold"><dt>Clinic keeps</dt><dd className="tabular-nums">{inr(d.clinicKeeps.keepsPaise)}{d.clinicKeeps.percent != null && ` (${d.clinicKeeps.percent}%)`}</dd></div>
            </dl>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 items-start">
          <div className={cn(card, 'overflow-x-auto')}>
            <div className="flex items-center justify-between px-4 pt-3 pb-2"><h3 className="text-sm font-semibold">Therapists</h3><span className="text-sm font-bold tabular-nums">{inr(d.therapistsPaise)}</span></div>
            {!d.therapists.length ? <Empty text="No therapists on payroll." /> : (
              <table className="w-full min-w-[520px]">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Therapist</th><th className={th}>Pay</th><th className={cn(th, 'text-right')}>Sessions</th><th className={cn(th, 'text-right')}>Net</th><th className={th}>Status</th></tr></thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {d.therapists.map(l => (
                    <tr key={l.personId}>
                      <td className={td}><Link href={`/dashboard/therapy/salary/therapists/${l.personId}?month=${month}`} className="font-medium text-violet-700 dark:text-violet-400 hover:underline">{l.name}</Link><p className="text-xs text-zinc-500">{l.therapies?.join(' · ')}</p></td>
                      <td className={td}>{modelText(l)}</td>
                      <td className={cn(td, 'text-right tabular-nums')}>{l.breakdown.paidSessions ?? 0}</td>
                      <td className={cn(td, 'text-right tabular-nums font-semibold')}>{inr(l.netPaise)}</td>
                      <td className={td}><PaidPill status={l.status} paidOn={l.paidOn} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className={cn(card, 'overflow-x-auto')}>
            <div className="flex items-center justify-between px-4 pt-3 pb-2"><h3 className="text-sm font-semibold">Staff</h3>
              <div className="flex items-center gap-3"><Link href={`/dashboard/therapy/salary/staff?month=${month}`} className="text-xs font-semibold text-violet-700 hover:underline">Attendance &amp; details →</Link><span className="text-sm font-bold tabular-nums">{inr(d.staffPaise)}</span></div></div>
            {!d.staff.length ? <Empty text="No staff on payroll." action={<Link className={btn.outline} href={`/dashboard/therapy/salary/staff?month=${month}`}>Add staff</Link>} /> : (
              <table className="w-full min-w-[520px]">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Staff</th><th className={cn(th, 'text-right')}>Salary</th><th className={cn(th, 'text-right')}>± </th><th className={cn(th, 'text-right')}>Net</th><th className={th}>Status</th></tr></thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {d.staff.map(l => (
                    <tr key={l.personId}>
                      <td className={td}><p className="font-medium">{l.name}</p><p className="text-xs text-zinc-500">{l.role}{l.branchName ? ` · ${l.branchName}` : ''}</p></td>
                      <td className={cn(td, 'text-right tabular-nums')}>{inr(l.grossPaise)}</td>
                      <td className={cn(td, 'text-right tabular-nums text-xs whitespace-nowrap')}>{l.deductionsPaise ? <span className="text-rose-600">−{inr(l.deductionsPaise)}</span> : null}{l.additionsPaise ? <span className="text-emerald-600 block">+{inr(l.additionsPaise)}</span> : null}</td>
                      <td className={cn(td, 'text-right tabular-nums font-semibold')}>{inr(l.netPaise)}</td>
                      <td className={td}><PaidPill status={l.status} paidOn={l.paidOn} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </>}

      {confirm && d && (
        <Modal open onClose={() => setConfirm(null)} title={confirm === 'send' ? `Send ${monthLabel(month)} salaries to Expenses?` : `Undo send for ${monthLabel(month)}?`}>
          {confirm === 'send' ? (
            <div className="space-y-2 text-sm text-zinc-700 dark:text-zinc-300">
              <p>Two entries will be added to Expenses (category &quot;Salary&quot;, all branches, dated {monthLabel(month)} end):</p>
              {!clinic ? <div className="h-24 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" /> : <ul className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 space-y-1">
                <li className="flex justify-between"><span>Salaries – Therapists</span><b className="tabular-nums">{inr(clinic.therapistsPaise)}</b></li>
                <li className="flex justify-between"><span>Salaries – Staff</span><b className="tabular-nums">{inr(clinic.staffPaise)}</b></li>
                <li className="flex justify-between border-t border-zinc-200 dark:border-zinc-700 pt-1"><span>Total · whole clinic</span><b className="tabular-nums">{inr(clinic.totalPaise)}</b></li>
              </ul>}
              <p>After this the month is locked: sessions, attendance and pay terms of {monthLabel(month)} cannot change. A correction goes to the next month as an adjustment.</p>
            </div>
          ) : (
            <div className="space-y-2"><p className="text-sm text-zinc-600">The two Expense entries will be removed and the month opens again.</p>
              <label className={labelCls}>Reason *</label><input className={inputCls} value={reason} onChange={e => setReason(e.target.value)} autoFocus /></div>
          )}
          <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={() => setConfirm(null)}>Cancel</button>
            <button className={confirm === 'send' ? btn.primary : btn.danger} disabled={busy || (confirm === 'undo' && !reason.trim()) || (confirm === 'send' && !clinic)} onClick={send}>{confirm === 'send' ? 'Send & lock month' : 'Undo send'}</button></div>
        </Modal>
      )}
    </div>
  )
}
