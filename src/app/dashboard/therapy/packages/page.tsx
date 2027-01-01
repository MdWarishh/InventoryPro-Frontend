'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { MessageCircle, Plus, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Child, Payment, Renewals, TherapyPackage } from '@/types/therapy.types'
import { Empty, Kpi, Modal, PackagePill, PageTitle, Pill, Skeleton, btn, card, fmtDate, fmtShort, inputCls, inr, labelCls, td, th, useLatest } from '../_components/ui'
import { ChildSearch, useListBranch } from '../_components/hooks'
import { PackageForm, PaymentForm, WhatsAppPanel } from '../_components/modals'

const FILTERS = [
  { key: 'needs_action', label: 'Needs action' },
  { key: 'payment_due', label: 'Payment due' },
  { key: 'reminder_sent', label: 'Reminder sent' },
  { key: 'all', label: 'All' },
] as const

export default function PackagesPage() {
  const { hasPermission, isSuperAdmin, isBranchAdmin } = useAuth()
  const branchId = useListBranch()
  const [tab, setTab] = useState<'renewals' | 'payments'>('renewals')
  const [filter, setFilter] = useState<string>('needs_action')
  const [data, setData] = useState<Renewals | null>(null)
  const [selected, setSelected] = useState<TherapyPackage | null>(null)
  const [modal, setModal] = useState<null | { kind: 'renew' | 'pay'; pkg: TherapyPackage } | { kind: 'new' }>(null)
  const canAct = hasPermission('THERAPY_PACKAGES', 'canCreate')

  const latest = useLatest()
  const load = useCallback(() => { const ok = latest(); return therapyApi.renewals({ filter, branchId: branchId || undefined }).then(d => {
    if (!ok()) return
    setData(d)
    setSelected(s => d.rows.find(r => r.id === s?.id) ?? d.rows[0] ?? null)
  }).catch(e => toast.error(apiError(e, 'Could not load'))) }, [filter, branchId]) // eslint-disable-line react-hooks/exhaustive-deps
  const allowed = hasPermission('THERAPY_PACKAGES', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])

  if (!hasPermission('THERAPY_PACKAGES', 'canView')) return <NoAccess page="Packages & Renewals" />
  const k = data?.kpis
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb="Therapy" title="Packages & Renewals">
        <div className="inline-flex rounded-lg border border-zinc-200 dark:border-zinc-700 p-0.5 bg-white dark:bg-zinc-900">
          {(['renewals', 'payments'] as const).map(t => <button key={t} onClick={() => setTab(t)} className={cn('h-8 px-3 rounded-md text-sm font-medium capitalize', tab === t ? 'bg-violet-600 text-white' : 'text-zinc-600 dark:text-zinc-300')}>{t}</button>)}
        </div>
        {canAct && <button className={btn.primary} onClick={() => setModal({ kind: 'new' })}><Plus className="w-4 h-4" /> New package</button>}
      </PageTitle>

      {tab === 'payments' ? <PaymentsTab branchId={branchId} canDelete={isSuperAdmin || isBranchAdmin} /> : <>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label={`Ending soon (≤${data?.threshold ?? 3} left)`} value={k?.ending ?? '—'} tone="text-amber-600" />
          <Kpi label="Finished · renew now" value={k?.finished ?? '—'} tone="text-rose-600" danger={!!k?.finished} />
          <Kpi label="Payment due" value={k ? inr(k.duePaise, { decimals: 'auto' }) : '—'} sub={k ? `${k.dueChildren} children` : undefined} tone="text-rose-600" />
          <Kpi label="Active packages" value={k?.active ?? '—'} />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map(f => (
            <button key={f.key} onClick={() => setFilter(f.key)} aria-pressed={filter === f.key}
              className={cn('h-9 px-3.5 rounded-full text-sm font-medium border transition-colors', filter === f.key ? 'bg-violet-600 border-violet-600 text-white' : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50')}>
              {f.label} <span className={cn('ml-1 tabular-nums', filter === f.key ? 'text-violet-100' : 'text-zinc-400')}>{data?.counts[f.key] ?? ''}</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_380px] gap-4 items-start">
          <div className={cn(card, 'overflow-x-auto min-w-0')}>
            {!data ? <Skeleton rows={6} /> : !data.rows.length ? <Empty text={filter === 'needs_action' ? 'Nothing needs action right now. 🎉' : 'No packages here.'} /> : (
              <table className="w-full min-w-[620px]">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr>
                  <th className={th}>Child</th><th className={th}>Therapy</th><th className={th}>Sessions left</th><th className={cn(th, 'text-right')}>Amount due</th><th className={th}>Reminder</th><th className={th}></th>
                </tr></thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {data.rows.map(r => (
                    <tr key={r.id} onClick={() => setSelected(r)} className={cn('cursor-pointer', selected?.id === r.id ? 'bg-violet-50/70 dark:bg-violet-950/20' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/40')}>
                      <td className={td}><Link href={`/dashboard/therapy/children/${r.childId}`} onClick={e => e.stopPropagation()} className="font-medium text-violet-700 dark:text-violet-400 hover:underline whitespace-nowrap">{r.child.name}</Link><p className="text-xs text-zinc-500 truncate max-w-[150px]">{r.child.parentName ?? r.child.code}</p></td>
                      <td className={td}>{r.therapyType.name}</td>
                      <td className={td}><PackagePill p={{ left: r.left, total: r.totalSessions, state: r.state }} threshold={data.threshold} /></td>
                      <td className={cn(td, 'text-right tabular-nums')}>{r.amountDuePaise ? <span className="font-semibold text-rose-600">{inr(r.amountDuePaise, { decimals: 'auto' })}</span> : '—'}{r.paymentDue && <span className="text-[11px] text-rose-600"> · {r.dueDays} d</span>}
                        <p className="text-[11px] text-zinc-500 whitespace-nowrap">{r.lastPayment ? `Last ${fmtShort(r.lastPayment.paidOn)} · ${inr(r.lastPayment.amountPaise, { decimals: 'auto' })}` : 'No payment yet'}</p></td>
                      <td className={td}>{r.lastReminder ? <Pill cls="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">Sent {fmtShort(r.lastReminder.sentAt)}</Pill> : <span className="text-xs text-zinc-400 whitespace-nowrap">Not sent</span>}</td>
                      <td className={cn(td, 'whitespace-nowrap')} onClick={e => e.stopPropagation()}>
                        {canAct && <div className="flex gap-1">
                          {r.ending && <button className={cn(btn.primary, 'h-8 px-2.5 text-xs')} onClick={() => setModal({ kind: 'renew', pkg: r })}>Renew</button>}
                          {r.amountDuePaise > 0 && <button className={cn(btn.outline, 'h-8 px-2.5 text-xs')} onClick={() => setModal({ kind: 'pay', pkg: r })}>₹ Pay</button>}
                          <button className={cn(btn.outline, 'h-8 w-8 px-0 text-emerald-700')} aria-label="WhatsApp" onClick={() => setSelected(r)}><MessageCircle className="w-4 h-4" /></button>
                        </div>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          <div className={cn(card, 'p-4 xl:sticky xl:top-4')}>
            {selected && canAct ? <WhatsAppPanel key={selected.id} packageId={selected.id} onSent={load} />
              : <p className="text-sm text-zinc-500">{canAct ? 'Choose a row to prepare a WhatsApp reminder.' : 'WhatsApp reminders need the Packages create permission.'}</p>}
          </div>
        </div>
      </>}

      {modal?.kind === 'new' && <NewPackage onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal?.kind === 'renew' && <PackageForm child={{ id: modal.pkg.childId, name: modal.pkg.child.name }} renewOf={modal.pkg} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
      {modal?.kind === 'pay' && <PaymentForm childId={modal.pkg.childId} childName={modal.pkg.child.name} packages={[modal.pkg]} packageId={modal.pkg.id} onClose={() => setModal(null)} onSaved={() => { setModal(null); load() }} />}
    </div>
  )
}

function NewPackage({ onClose, onSaved }: { onClose: () => void; onSaved: () => void }) {
  const [child, setChild] = useState<Child | null>(null)
  if (child) return <PackageForm child={child} onClose={onClose} onSaved={onSaved} />
  return (
    <Modal open onClose={onClose} title="New package">
      <label className={labelCls}>Child</label>
      <ChildSearch value={child} onChange={setChild} autoFocus />
    </Modal>
  )
}

function PaymentsTab({ branchId, canDelete }: { branchId: string | null; canDelete: boolean }) {
  const [rows, setRows] = useState<(Payment & { package?: { totalSessions: number } | null })[] | null>(null)
  const [removing, setRemoving] = useState<Payment | null>(null)
  const [reason, setReason] = useState('')
  const load = useCallback(() => therapyApi.payments({ branchId: branchId || undefined }).then(setRows).catch(e => toast.error(apiError(e))), [branchId])
  useEffect(() => { load() }, [load])
  const remove = async () => {
    if (!removing) return
    try { await therapyApi.deletePayment(removing.id, reason); toast.success('Payment deleted'); setRemoving(null); setReason(''); load() } catch (e) { toast.error(apiError(e)) }
  }
  const total = rows?.reduce((a, r) => a + r.amountPaise, 0) ?? 0
  return (
    <div className={cn(card, 'overflow-x-auto')}>
      {!rows ? <Skeleton rows={6} /> : !rows.length ? <Empty text="No payments yet." /> : (
        <table className="w-full min-w-[640px]">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Date</th><th className={th}>Child</th><th className={th}>Mode</th><th className={th}>Reference</th><th className={cn(th, 'text-right')}>Amount</th>{canDelete && <th className={th}></th>}</tr></thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {rows.map(r => (
              <tr key={r.id}>
                <td className={cn(td, 'whitespace-nowrap')}>{fmtDate(r.paidOn)}</td>
                <td className={td}>{r.child?.name}<span className="text-xs text-zinc-500"> · {r.child?.code}</span></td>
                <td className={td}>{r.mode}</td>
                <td className={cn(td, 'text-zinc-500')}>{r.reference ?? ''}</td>
                <td className={cn(td, 'text-right tabular-nums font-medium')}>{inr(r.amountPaise, { decimals: 'auto' })}</td>
                {canDelete && <td className={td}><button aria-label="Delete payment" onClick={() => setRemoving(r)} className="text-zinc-400 hover:text-rose-600"><Trash2 className="w-4 h-4" /></button></td>}
              </tr>
            ))}
          </tbody>
          <tfoot><tr className="bg-zinc-50 dark:bg-zinc-800/50"><td className={cn(td, 'font-semibold')} colSpan={4}>Total ({rows.length})</td><td className={cn(td, 'text-right font-bold tabular-nums')}>{inr(total, { decimals: 'auto' })}</td>{canDelete && <td />}</tr></tfoot>
        </table>
      )}
      {removing && (
        <Modal open onClose={() => setRemoving(null)} title="Delete payment">
          <p className="text-sm text-zinc-600 mb-3">{inr(removing.amountPaise, { decimals: 'auto' })} from {removing.child?.name} on {fmtDate(removing.paidOn)}. It stays in the audit log.</p>
          <label className={labelCls}>Reason *</label><input className={inputCls} value={reason} onChange={e => setReason(e.target.value)} autoFocus />
          <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={() => setRemoving(null)}>Cancel</button><button className={btn.danger} disabled={!reason.trim()} onClick={remove}>Delete</button></div>
        </Modal>
      )}
    </div>
  )
}
