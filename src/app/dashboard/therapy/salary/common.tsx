'use client'

import { useState } from 'react'
import { toast } from 'sonner'
import { Lock } from 'lucide-react'
import { therapyApi, apiError } from '@/services/therapy.service'
import { Modal, Pill, btn, inputCls, labelCls, todayIST } from '../_components/ui'

export function RunStatus({ status }: { status: string }) {
  if (status === 'SENT') return <Pill cls="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300"><Lock className="w-3 h-3" /> Sent to Expenses · locked</Pill>
  return <Pill cls="bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">Draft · still changing</Pill>
}

export function PaidPill({ status, paidOn }: { status: 'PENDING' | 'PAID'; paidOn?: string | null }) {
  return status === 'PAID'
    ? <Pill cls="bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">Paid{paidOn ? ` · ${new Date(paidOn).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' })}` : ''}</Pill>
    : <Pill cls="bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300">Pending</Pill>
}

export function MarkPaidModal({ month, personType, personId, name, onClose, onSaved }: { month: string; personType: 'THERAPIST' | 'STAFF'; personId: string; name: string; onClose: () => void; onSaved: () => void }) {
  const [mode, setMode] = useState('BANK'); const [paidOn, setPaidOn] = useState(todayIST()); const [saving, setSaving] = useState(false)
  const save = async () => {
    setSaving(true)
    try { await therapyApi.markPaid({ month, personType, personId, mode, paidOn }); toast.success(`${name}: marked paid`); onSaved() } catch (e) { toast.error(apiError(e)) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={`Mark paid · ${name}`}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>Paid by</label><select className={inputCls} value={mode} onChange={e => setMode(e.target.value)}>{['BANK', 'UPI', 'CASH', 'CARD'].map(m => <option key={m}>{m}</option>)}</select></div>
        <div><label className={labelCls}>Paid on</label><input type="date" className={inputCls} value={paidOn} onChange={e => setPaidOn(e.target.value)} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.green} disabled={saving} onClick={save}>Mark paid</button></div>
    </Modal>
  )
}

export const monthParam = () => (typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('month') : null)
