'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { CheckCircle2, Printer, SlidersHorizontal } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { PayModel, TherapistSalary } from '@/types/therapy.types'
import { Empty, Kpi, MODEL_LABEL, Modal, PageTitle, PeriodPicker, Skeleton, btn, card, fmtDate, fmtShort, inputCls, inr, labelCls, monthLabel, pct, td, th, thisMonth, useLatest } from '../../../_components/ui'
import { MarkPaidModal, PaidPill, RunStatus, monthParam } from '../../common'

export default function TherapistSalaryPage() {
  const { id } = useParams<{ id: string }>()
  const { hasPermission, isSuperAdmin, isBranchAdmin } = useAuth()
  const [month, setMonth] = useState(thisMonth())
  useEffect(() => { const m = monthParam(); if (m) setMonth(m) }, [])
  const [d, setD] = useState<TherapistSalary | null>(null)
  const [modal, setModal] = useState<'terms' | 'paid' | null>(null)
  const latest = useLatest()
  const load = useCallback(() => { const ok = latest(); return therapyApi.therapistSalary(id, month).then(x => { if (ok()) setD(x) }).catch(e => toast.error(apiError(e, 'Could not load'))) }, [id, month]) // eslint-disable-line react-hooks/exhaustive-deps
  const allowed = hasPermission('PAYROLL', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])

  if (!hasPermission('PAYROLL', 'canView')) return <NoAccess page="Therapist Salary" />
  if (!d) return <div className="p-6"><Skeleton rows={10} /></div>
  const t = d.therapist
  const term = d.payTerms[0]
  const net = d.line?.netPaise ?? 0
  const segs: { model: PayModel | null; from: string; to: string; days: number; sessions: number; payPaise: number; basePaise?: number; percentWouldPay?: number }[] = d.line?.breakdown.segments ?? []
  const adjustments: { amountPaise: number; reason: string }[] = d.line?.breakdown.adjustments ?? []

  return (
    <div className="p-4 sm:p-6 space-y-4 print:p-0">
      <PageTitle crumb={<><Link href="/dashboard/therapy/salary" className="hover:underline">Staff Salary</Link> › {t.name}</>} title={`${t.name} · ${monthLabel(month)}`}>
        <RunStatus status={d.runStatus} />
        <div className="print:hidden"><PeriodPicker month={month} setMonth={setMonth} showYear={false} /></div>
        <button className={cn(btn.outline, 'print:hidden')} onClick={() => window.print()}><Printer className="w-4 h-4" /> Payslip</button>
        {isSuperAdmin && <button className={cn(btn.outline, 'print:hidden')} onClick={() => setModal('terms')}><SlidersHorizontal className="w-4 h-4" /> Change % / model</button>}
        {(isSuperAdmin || isBranchAdmin) && d.line && d.payment.status !== 'PAID' && <button className={cn(btn.green, 'print:hidden')} onClick={() => setModal('paid')}><CheckCircle2 className="w-4 h-4" /> Mark paid</button>}
      </PageTitle>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label="Salary this month" value={inr(net)} highlight sub={<PaidPill status={d.payment.status} paidOn={d.payment.paidOn} />} />
        <Kpi label="Paid sessions" value={d.totals.sessions} sub={`${d.totals.children} children`} />
        <Kpi label="Billed for these sessions" value={inr(d.totals.billedPaise)} />
        <Kpi label={`Earned in ${month.slice(0, 4)}`} value={inr(d.yearEarnedPaise)} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 items-start">
        <div className={cn(card, 'overflow-x-auto')}>
          <h3 className="text-sm font-semibold px-4 pt-3 pb-2">Child-wise · fee and share saved with each session</h3>
          {!d.rows.length ? <Empty text="No sessions this month." /> : (
            <table className="w-full min-w-[720px]">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr>
                <th className={th}>Child</th><th className={th}>Therapy</th><th className={cn(th, 'text-right')}>Fee / session</th><th className={cn(th, 'text-right')}>Share</th><th className={cn(th, 'text-right')}>Per session</th><th className={cn(th, 'text-right')}>Sessions</th><th className={cn(th, 'text-right')}>Earning</th>
              </tr></thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {d.rows.map((r, i) => (
                  <tr key={i}>
                    <td className={td}><p className="font-medium">{r.child.name}</p><p className="text-xs text-zinc-500">{r.child.code}{r.from !== r.to ? ` · ${fmtShort(r.from)}–${fmtShort(r.to)}` : ` · ${fmtShort(r.from)}`}</p></td>
                    <td className={td}>{r.therapy}</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{inr(r.feePaise, { decimals: 'auto' })}</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{r.payModel === 'PERCENTAGE' || r.payModel === 'HYBRID' ? pct(r.shareBp) : r.payModel ? MODEL_LABEL[r.payModel] : '—'}</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{r.perSessionPaise != null ? inr(r.perSessionPaise) : '—'}</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{r.sessions}{r.unpaid ? <span className="block text-[11px] text-zinc-400 whitespace-nowrap">+{r.unpaid} not paid</span> : null}</td>
                    <td className={cn(td, 'text-right tabular-nums font-semibold')}>{inr(r.earningPaise)}</td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr className="bg-zinc-50 dark:bg-zinc-800/50 font-bold">
                <td className={td} colSpan={5}>Total from sessions</td><td className={cn(td, 'text-right tabular-nums')}>{d.totals.sessions}</td><td className={cn(td, 'text-right tabular-nums')}>{inr(d.totals.earningPaise)}</td>
              </tr></tfoot>
            </table>
          )}
        </div>

        <div className="space-y-4">
          <div className={cn(card, 'p-4')}>
            <h3 className="text-sm font-semibold mb-2">How this month is paid</h3>
            {!segs.length ? <p className="text-sm text-amber-700">No pay terms for this month. {isSuperAdmin ? 'Use “Change % / model”.' : 'Ask the admin to set them.'}</p> : (
              <ul className="space-y-2 text-sm">{segs.map((s, i) => (
                <li key={i} className="rounded-lg bg-zinc-50 dark:bg-zinc-800/50 p-2.5">
                  <div className="flex justify-between"><span className="font-medium">{s.model ? MODEL_LABEL[s.model] : 'No terms'}</span><span className="tabular-nums font-semibold">{inr(s.payPaise)}</span></div>
                  <p className="text-xs text-zinc-500">{fmtShort(s.from)}–{fmtShort(s.to)} · {s.days} days · {s.sessions} sessions</p>
                  {s.percentWouldPay != null && <p className="text-xs text-zinc-500">At the % it would be {inr(s.percentWouldPay)}</p>}
                </li>))}
                {adjustments.map((a, i) => <li key={`a${i}`} className="flex justify-between text-sm"><span className="text-zinc-600">Adjustment · {a.reason}</span><span className={cn('tabular-nums', a.amountPaise < 0 ? 'text-rose-600' : 'text-emerald-600')}>{inr(a.amountPaise)}</span></li>)}
                <li className="flex justify-between border-t border-zinc-200 dark:border-zinc-700 pt-2 font-bold"><span>Net salary</span><span className="tabular-nums">{inr(net)}</span></li>
              </ul>
            )}
          </div>
          <div className={cn(card, 'p-4')}>
            <h3 className="text-sm font-semibold mb-2">Pay terms history</h3>
            {!d.payTerms.length ? <p className="text-sm text-zinc-500">None.</p> : <ul className="space-y-1 text-sm">{d.payTerms.map(p => (
              <li key={p.id} className="flex justify-between gap-2"><span>{MODEL_LABEL[p.model]}{p.model === 'PERCENTAGE' ? ` ${pct(p.shareBp)}` : p.model === 'FIXED' ? ` ${inr(p.fixedMonthlyPaise, { decimals: 'auto' })}` : p.model === 'PER_SESSION_FLAT' ? ` ${inr(p.flatPerSessionPaise, { decimals: 'auto' })}` : ` ${inr(p.hybridBasePaise, { decimals: 'auto' })} + ${pct(p.hybridShareBp)} after ${p.hybridTargetSessions}`}</span><span className="text-zinc-500 whitespace-nowrap">from {fmtDate(p.effectiveFrom)}</span></li>))}</ul>}
            {term && <p className="text-xs text-zinc-500 mt-2">A change applies from its date. Sessions already saved keep their old share.</p>}
          </div>
          {d.rateChanges.length > 0 && <div className={cn(card, 'p-4')}>
            <h3 className="text-sm font-semibold mb-2">Special child fees</h3>
            <ul className="space-y-1 text-sm">{d.rateChanges.map(r => <li key={r.id} className="flex justify-between gap-2"><span>{r.child.name} · {inr(r.feePerSessionPaise, { decimals: 'auto' })}</span><span className="text-zinc-500">from {fmtShort(r.effectiveFrom)}</span></li>)}</ul>
          </div>}
        </div>
      </div>

      {modal === 'terms' && <PayTermsModal therapistId={t.id} name={t.name} month={month} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal === 'paid' && <MarkPaidModal month={month} personType="THERAPIST" personId={t.id} name={t.name} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
    </div>
  )
}

function PayTermsModal({ therapistId, name, month, onClose, onSaved }: { therapistId: string; name: string; month: string; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ model: 'PERCENTAGE' as PayModel, sharePercent: '', fixedMonthly: '', flatPerSession: '', hybridBase: '', hybridTargetSessions: '', hybridSharePercent: '', effectiveFrom: `${month < thisMonth() ? thisMonth() : month}-01`, note: '' })
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const save = async () => { setSaving(true); try { await therapyApi.addPayTerm(therapistId, f); toast.success('Pay terms saved'); onSaved() } catch (e) { toast.error(apiError(e)) } finally { setSaving(false) } }
  return (
    <Modal open onClose={onClose} title={`Change pay · ${name}`}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><label className={labelCls}>Model</label><select className={inputCls} value={f.model} onChange={e => set('model', e.target.value)}>{(Object.keys(MODEL_LABEL) as PayModel[]).map(m => <option key={m} value={m}>{MODEL_LABEL[m]}</option>)}</select></div>
        {f.model === 'PERCENTAGE' && <div><label className={labelCls}>Share of fee (%)</label><input inputMode="decimal" className={inputCls} value={f.sharePercent} onChange={e => set('sharePercent', e.target.value)} /></div>}
        {f.model === 'FIXED' && <><div><label className={labelCls}>Monthly ₹</label><input inputMode="decimal" className={inputCls} value={f.fixedMonthly} onChange={e => set('fixedMonthly', e.target.value)} /></div>
          <div><label className={labelCls}>% for comparison (optional)</label><input inputMode="decimal" className={inputCls} value={f.sharePercent} onChange={e => set('sharePercent', e.target.value)} /></div></>}
        {f.model === 'PER_SESSION_FLAT' && <div><label className={labelCls}>₹ per session</label><input inputMode="decimal" className={inputCls} value={f.flatPerSession} onChange={e => set('flatPerSession', e.target.value)} /></div>}
        {f.model === 'HYBRID' && <><div><label className={labelCls}>Base ₹ / month</label><input inputMode="decimal" className={inputCls} value={f.hybridBase} onChange={e => set('hybridBase', e.target.value)} /></div>
          <div><label className={labelCls}>Target sessions</label><input type="number" className={inputCls} value={f.hybridTargetSessions} onChange={e => set('hybridTargetSessions', e.target.value)} /></div>
          <div><label className={labelCls}>% after target</label><input inputMode="decimal" className={inputCls} value={f.hybridSharePercent} onChange={e => set('hybridSharePercent', e.target.value)} /></div></>}
        <div><label className={labelCls}>Effective from</label><input type="date" className={inputCls} value={f.effectiveFrom} onChange={e => set('effectiveFrom', e.target.value)} /></div>
        <div className="col-span-2"><label className={labelCls}>Note</label><input className={inputCls} value={f.note} onChange={e => set('note', e.target.value)} placeholder="Raised after 1 year" /></div>
      </div>
      <p className="mt-2 text-xs text-zinc-500">Sessions before this date keep the share saved with them. A locked (sent) month cannot change.</p>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} disabled={saving} onClick={save}>Save pay terms</button></div>
    </Modal>
  )
}
