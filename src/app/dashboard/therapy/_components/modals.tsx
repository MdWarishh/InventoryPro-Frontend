'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Copy, Loader2, MessageCircle, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Child, Schedule, TherapyPackage, WhatsAppMessage } from '@/types/therapy.types'
import { Modal, WEEKDAYS, btn, inputCls, inr, labelCls, rupeesInput, todayIST } from './ui'
import { useMasters, useOneBranch } from './hooks'

// ── Child form ───────────────────────────────────────────────────────────────
const REFERRED = ['Meta ad', 'Instagram', 'Google', 'Doctor', 'Walk-in', 'Friend / family', 'Other']
export function ChildForm({ child, onClose, onSaved }: { child?: Child | null; onClose: () => void; onSaved: (c: Child) => void }) {
  const { branchId, setBranchId, branches, isSuperAdmin } = useOneBranch()
  const [f, setF] = useState({
    name: child?.name ?? '', dob: child?.dob?.slice(0, 10) ?? '', gender: child?.gender ?? '', parentName: child?.parentName ?? '',
    parentRelation: child?.parentRelation ?? '', phone: child?.phone ?? '', whatsappPhone: child?.whatsappPhone ?? '', address: child?.address ?? '',
    mainConcern: child?.mainConcern ?? '', referredBy: child?.referredBy ?? '', joinedOn: child?.joinedOn?.slice(0, 10) ?? todayIST(),
    status: child?.status ?? 'ACTIVE', notes: child?.notes ?? '',
  })
  const [similar, setSimilar] = useState<Child[]>([])
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  useEffect(() => {
    if (child || f.name.trim().length < 3) { setSimilar([]); return }
    const t = setTimeout(() => therapyApi.similarChildren(f.name, branchId).then(setSimilar).catch(() => {}), 300)
    return () => clearTimeout(t)
  }, [f.name, branchId, child])
  const save = async () => {
    if (!f.name.trim()) return toast.error("Child's name is required")
    setSaving(true)
    try {
      const body = { ...f, dob: f.dob || null, whatsappPhone: f.whatsappPhone || null, phone: f.phone || null, branchId: isSuperAdmin ? branchId : undefined }
      const c = child ? await therapyApi.updateChild(child.id, body) : await therapyApi.createChild(body)
      toast.success(child ? 'Child updated' : `Child added · ${c.code}`)
      onSaved(c)
    } catch (e) { toast.error(apiError(e, 'Could not save')) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={child ? `Edit ${child.name}` : 'Add child'} width="max-w-2xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="sm:col-span-2"><label className={labelCls}>Child&apos;s name *</label><input className={inputCls} value={f.name} onChange={e => set('name', e.target.value)} autoFocus />
          {similar.length > 0 && <p className="mt-1 text-xs text-amber-700">Possible duplicate: {similar.map(s => `${s.name} (${s.code})`).join(', ')}</p>}</div>
        <div><label className={labelCls}>Date of birth</label><input type="date" className={inputCls} value={f.dob} onChange={e => set('dob', e.target.value)} /></div>
        <div><label className={labelCls}>Gender</label><select className={inputCls} value={f.gender} onChange={e => set('gender', e.target.value)}><option value="">—</option><option>Male</option><option>Female</option><option>Other</option></select></div>
        <div><label className={labelCls}>Parent name</label><input className={inputCls} value={f.parentName} onChange={e => set('parentName', e.target.value)} placeholder="Mrs. Sana Khan" /></div>
        <div><label className={labelCls}>Relation</label><select className={inputCls} value={f.parentRelation} onChange={e => set('parentRelation', e.target.value)}><option value="">—</option><option value="mother">Mother</option><option value="father">Father</option><option value="guardian">Guardian</option></select></div>
        <div><label className={labelCls}>Phone</label><input className={inputCls} value={f.phone} onChange={e => set('phone', e.target.value)} placeholder="98765 43210" inputMode="tel" /></div>
        <div><label className={labelCls}>WhatsApp (if different)</label><input className={inputCls} value={f.whatsappPhone} onChange={e => set('whatsappPhone', e.target.value)} inputMode="tel" /></div>
        <div className="sm:col-span-2"><label className={labelCls}>Main concern</label><input className={inputCls} value={f.mainConcern} onChange={e => set('mainConcern', e.target.value)} placeholder="Speech delay, sensory needs" /></div>
        <div><label className={labelCls}>Referred by</label><select className={inputCls} value={f.referredBy} onChange={e => set('referredBy', e.target.value)}><option value="">—</option>{REFERRED.map(r => <option key={r}>{r}</option>)}</select></div>
        <div><label className={labelCls}>Joined on</label><input type="date" className={inputCls} value={f.joinedOn} onChange={e => set('joinedOn', e.target.value)} /></div>
        {child && <div><label className={labelCls}>Status</label><select className={inputCls} value={f.status} onChange={e => set('status', e.target.value)}><option value="ACTIVE">Active</option><option value="ON_HOLD">On hold</option><option value="DISCHARGED">Discharged</option></select></div>}
        {isSuperAdmin && !child && <div><label className={labelCls}>Branch</label><select className={inputCls} value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div>}
        <div className="sm:col-span-2"><label className={labelCls}>Address</label><input className={inputCls} value={f.address} onChange={e => set('address', e.target.value)} /></div>
        <div className="sm:col-span-2"><label className={labelCls}>Notes</label><textarea className={cn(inputCls, 'h-16 py-2')} value={f.notes} onChange={e => set('notes', e.target.value)} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button>
        <button className={btn.primary} onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} {child ? 'Save changes' : 'Add child'}</button></div>
    </Modal>
  )
}

// ── New / renew package ──────────────────────────────────────────────────────
export function PackageForm({ child, renewOf, onClose, onSaved }: { child: { id: string; name: string; branchId?: string }; renewOf?: TherapyPackage | null; onClose: () => void; onSaved: () => void }) {
  const { types, therapists } = useMasters(child.branchId)
  const [f, setF] = useState({
    therapyTypeId: renewOf?.therapyTypeId ?? '', therapistId: renewOf?.therapistId ?? '', totalSessions: String(renewOf?.totalSessions ?? ''),
    amountTotal: rupeesInput(renewOf?.amountTotalPaise) ?? '', startDate: todayIST(), notes: '', payAmount: '', payMode: 'UPI', payRef: '',
  })
  const [saving, setSaving] = useState(false)
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  useEffect(() => {
    if (renewOf) return
    const t = types.find(x => x.id === f.therapyTypeId)
    if (t && !f.totalSessions && t.defaultPackageSessions) set('totalSessions', String(t.defaultPackageSessions))
  }, [f.therapyTypeId, types]) // eslint-disable-line react-hooks/exhaustive-deps
  const per = Number(f.totalSessions) > 0 && Number(f.amountTotal) >= 0 ? Math.round((Number(f.amountTotal) * 100) / Number(f.totalSessions)) : null
  const save = async () => {
    if (!f.therapyTypeId) return toast.error('Choose the therapy')
    setSaving(true)
    try {
      const body = { childId: child.id, therapyTypeId: f.therapyTypeId, therapistId: f.therapistId || null, totalSessions: Number(f.totalSessions), amountTotal: f.amountTotal || 0, startDate: f.startDate, notes: f.notes, payment: f.payAmount ? { amount: f.payAmount, mode: f.payMode, reference: f.payRef } : undefined }
      if (renewOf) await therapyApi.renewPackage(renewOf.id, body); else await therapyApi.createPackage(body)
      toast.success(renewOf ? 'Package renewed' : 'Package created'); onSaved()
    } catch (e) { toast.error(apiError(e, 'Could not save')) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={renewOf ? `Renew · ${child.name}` : `New package · ${child.name}`}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>Therapy *</label><select className={inputCls} value={f.therapyTypeId} disabled={!!renewOf} onChange={e => set('therapyTypeId', e.target.value)}><option value="">Choose…</option>{types.filter(t => !t.isAssessment).map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <div><label className={labelCls}>Therapist</label><select className={inputCls} value={f.therapistId} onChange={e => set('therapistId', e.target.value)}><option value="">—</option>{therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select></div>
        <div><label className={labelCls}>Sessions *</label><input type="number" min={1} className={inputCls} value={f.totalSessions} onChange={e => set('totalSessions', e.target.value)} /></div>
        <div><label className={labelCls}>Package amount (₹) *</label><input inputMode="decimal" className={inputCls} value={f.amountTotal} onChange={e => set('amountTotal', e.target.value)} /></div>
        <p className="col-span-2 -mt-1 text-xs text-zinc-500">{per != null ? `Fee per session = ${inr(per, { decimals: 'auto' })} (used for therapist pay unless the child has a special fee).` : ' '}</p>
        <div><label className={labelCls}>Start date</label><input type="date" className={inputCls} value={f.startDate} onChange={e => set('startDate', e.target.value)} /></div>
        <div><label className={labelCls}>Notes</label><input className={inputCls} value={f.notes} onChange={e => set('notes', e.target.value)} /></div>
        <div className="col-span-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 grid grid-cols-3 gap-2">
          <p className="col-span-3 text-xs font-semibold text-zinc-600">Payment received now (optional)</p>
          <input inputMode="decimal" className={inputCls} placeholder="Amount ₹" value={f.payAmount} onChange={e => set('payAmount', e.target.value)} />
          <select className={inputCls} value={f.payMode} onChange={e => set('payMode', e.target.value)}>{['CASH', 'UPI', 'CARD', 'BANK'].map(m => <option key={m}>{m}</option>)}</select>
          <input className={inputCls} placeholder="Ref / UTR" value={f.payRef} onChange={e => set('payRef', e.target.value)} />
        </div>
      </div>
      {renewOf && <p className="mt-2 text-xs text-zinc-500">The old package stays in history. Any unpaid sessions of this therapy are added to the new package.</p>}
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button>
        <button className={btn.primary} onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} {renewOf ? 'Renew package' : 'Create package'}</button></div>
    </Modal>
  )
}

// ── Record payment ───────────────────────────────────────────────────────────
export function PaymentForm({ childId, childName, packages, packageId, onClose, onSaved }: { childId: string; childName: string; packages: TherapyPackage[]; packageId?: string; onClose: () => void; onSaved: () => void }) {
  const open = packages.filter(p => p.status !== 'CANCELLED')
  const [pkg, setPkg] = useState(packageId ?? open.find(p => p.amountDuePaise > 0)?.id ?? open[0]?.id ?? '')
  const due = open.find(p => p.id === pkg)?.amountDuePaise ?? 0
  const [amount, setAmount] = useState(due ? String(due / 100) : '')
  const [mode, setMode] = useState('UPI')
  const [paidOn, setPaidOn] = useState(todayIST())
  const [reference, setRef] = useState('')
  const [saving, setSaving] = useState(false)
  useEffect(() => { setAmount(due ? String(due / 100) : '') }, [pkg]) // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    setSaving(true)
    try { await therapyApi.recordPayment({ childId, packageId: pkg || null, amount, mode, paidOn, reference }); toast.success('Payment recorded'); onSaved() }
    catch (e) { toast.error(apiError(e, 'Could not save')) } finally { setSaving(false) }
  }
  return (
    <Modal open onClose={onClose} title={`Record payment · ${childName}`}>
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><label className={labelCls}>Package</label>
          <select className={inputCls} value={pkg} onChange={e => setPkg(e.target.value)}>
            <option value="">Not for a package</option>
            {open.map(p => <option key={p.id} value={p.id}>{p.therapyType.name} · {p.totalSessions} sessions · due {inr(p.amountDuePaise, { decimals: 'auto' })}</option>)}
          </select></div>
        <div><label className={labelCls}>Amount (₹)</label><input inputMode="decimal" className={inputCls} value={amount} onChange={e => setAmount(e.target.value)} autoFocus /></div>
        <div><label className={labelCls}>Mode</label><select className={inputCls} value={mode} onChange={e => setMode(e.target.value)}>{['CASH', 'UPI', 'CARD', 'BANK'].map(m => <option key={m}>{m}</option>)}</select></div>
        <div><label className={labelCls}>Paid on</label><input type="date" className={inputCls} value={paidOn} onChange={e => setPaidOn(e.target.value)} /></div>
        <div><label className={labelCls}>Reference</label><input className={inputCls} value={reference} onChange={e => setRef(e.target.value)} placeholder="UTR / receipt no." /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button>
        <button className={btn.green} onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} Save payment</button></div>
    </Modal>
  )
}

// ── WhatsApp reminder ────────────────────────────────────────────────────────
export function WhatsAppPanel({ packageId, childId, onSent, compact }: { packageId?: string; childId?: string; onSent?: () => void; compact?: boolean }) {
  const [template, setTemplate] = useState('PACKAGE_ENDING')
  const [templates, setTemplates] = useState<Record<string, { label: string }>>({})
  const [msg, setMsg] = useState<WhatsAppMessage | null>(null)
  const [text, setText] = useState('')
  useEffect(() => { therapyApi.settings().then(s => setTemplates(s.whatsappTemplates)).catch(() => {}) }, [])
  useEffect(() => {
    if (!packageId && !childId) return
    therapyApi.whatsapp({ packageId, childId, template }).then(m => { setMsg(m); setText(m.text) }).catch(e => toast.error(apiError(e)))
  }, [packageId, childId, template])
  const open = async () => {
    try {
      const r = await therapyApi.logReminder({ packageId, childId, template, text })
      window.open(r.link, '_blank', 'noopener')
      toast.success('WhatsApp opened · logged as "Reminder sent"')
      onSent?.()
    } catch (e) { toast.error(apiError(e, 'Could not open WhatsApp')) }
  }
  if (!msg) return <div className="h-40 rounded-xl bg-zinc-100 dark:bg-zinc-800 animate-pulse" />
  return (
    <div className="space-y-3">
      {!compact && <div className="flex items-baseline justify-between gap-2"><h3 className="text-sm font-semibold">WhatsApp reminder · {msg.childName}</h3><span className="text-xs text-zinc-500">{msg.phone ? `To +${msg.phone}` : ''}</span></div>}
      <div><label className={labelCls}>Message template</label>
        <select className={inputCls} value={template} onChange={e => setTemplate(e.target.value)}>
          {Object.entries(templates).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select></div>
      <div className="rounded-xl bg-[#efeae2] dark:bg-zinc-800 p-3">
        <textarea aria-label="Message" className="w-full min-h-[220px] rounded-lg bg-[#d9fdd3] dark:bg-emerald-950/60 p-3 text-sm text-zinc-800 dark:text-zinc-100 border-0 focus:ring-2 focus:ring-emerald-500/40 resize-y" value={text} onChange={e => setText(e.target.value)} />
      </div>
      {msg.phoneMissing ? <p className="text-sm font-medium text-rose-600">Phone missing — add a valid mobile number to the child profile.</p> : (
        <div className="flex gap-2">
          <button className={cn(btn.green, 'flex-1 h-11')} onClick={open}><MessageCircle className="w-4 h-4" /> Open in WhatsApp</button>
          <button className={cn(btn.outline, 'h-11')} onClick={() => { navigator.clipboard.writeText(text); toast.success('Copied') }}><Copy className="w-4 h-4" /> Copy</button>
        </div>
      )}
      <p className="text-xs text-zinc-500">Name, child, therapy, sessions left and due amount fill in automatically. WhatsApp opens with the text ready; press Send there. Each open is logged as &quot;Reminder sent&quot;.</p>
    </div>
  )
}

export function WhatsAppModal({ packageId, childId, onClose, onSent }: { packageId?: string; childId?: string; onClose: () => void; onSent?: () => void }) {
  return <Modal open onClose={onClose} title="WhatsApp reminder"><WhatsAppPanel packageId={packageId} childId={childId} compact onSent={() => { onSent?.(); onClose() }} /></Modal>
}

// ── Weekly plan editor ───────────────────────────────────────────────────────
export function ScheduleEditor({ childId, branchId, onClose, onChanged }: { childId: string; branchId: string; onClose: () => void; onChanged: () => void }) {
  const { types, therapists } = useMasters(branchId)
  const [rows, setRows] = useState<Schedule[]>([])
  const [f, setF] = useState({ therapyTypeId: '', therapistId: '', days: [] as number[], startTime: '', endTime: '' })
  const [saving, setSaving] = useState(false)
  const load = () => therapyApi.schedule(childId).then(setRows).catch(e => toast.error(apiError(e)))
  useEffect(() => { load() }, [childId]) // eslint-disable-line react-hooks/exhaustive-deps
  const add = async () => {
    if (!f.therapyTypeId || !f.therapistId || !f.days.length || !f.startTime) return toast.error('Choose therapy, therapist, days and time')
    setSaving(true)
    try {
      for (const weekday of f.days) await therapyApi.addSchedule(childId, { therapyTypeId: f.therapyTypeId, therapistId: f.therapistId, weekday, startTime: f.startTime, endTime: f.endTime || null, activeFrom: todayIST() })
      toast.success('Added to the weekly plan'); setF(s => ({ ...s, days: [] })); load(); onChanged()
    } catch (e) { toast.error(apiError(e, 'Could not save')) } finally { setSaving(false) }
  }
  const remove = async (id: string) => { try { await therapyApi.deleteSchedule(id); load(); onChanged() } catch (e) { toast.error(apiError(e)) } }
  return (
    <Modal open onClose={onClose} title="Weekly plan" width="max-w-2xl">
      <p className="text-sm text-zinc-500 mb-3">Today&apos;s Sessions fills itself from this plan.</p>
      <div className="space-y-1.5 mb-4">
        {rows.length === 0 && <p className="text-sm text-zinc-400">No plan yet.</p>}
        {rows.map(r => (
          <div key={r.id} className="flex items-center gap-3 rounded-lg border border-zinc-200 dark:border-zinc-700 px-3 py-2 text-sm">
            <span className="w-10 font-semibold">{WEEKDAYS[r.weekday]}</span><span className="tabular-nums w-24">{r.startTime}{r.endTime ? `–${r.endTime}` : ''}</span>
            <span className="flex-1">{r.therapyType.name} · {r.therapist.name}</span>
            <button onClick={() => remove(r.id)} aria-label="Remove" className="h-8 w-8 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 flex items-center justify-center"><Trash2 className="w-4 h-4" /></button>
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-2">
        <select className={inputCls} value={f.therapyTypeId} onChange={e => setF(s => ({ ...s, therapyTypeId: e.target.value }))}><option value="">Therapy…</option>{types.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <select className={inputCls} value={f.therapistId} onChange={e => setF(s => ({ ...s, therapistId: e.target.value }))}><option value="">Therapist…</option>{therapists.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}</select>
        <div className="col-span-2 flex flex-wrap gap-1.5">
          {[1, 2, 3, 4, 5, 6, 7].map(d => (
            <button key={d} type="button" onClick={() => setF(s => ({ ...s, days: s.days.includes(d) ? s.days.filter(x => x !== d) : [...s.days, d] }))}
              className={cn('h-9 w-12 rounded-lg text-sm font-medium border', f.days.includes(d) ? 'bg-violet-600 border-violet-600 text-white' : 'border-zinc-200 dark:border-zinc-700')}>{WEEKDAYS[d]}</button>
          ))}
        </div>
        <div><label className={labelCls}>From</label><input type="time" className={inputCls} value={f.startTime} onChange={e => setF(s => ({ ...s, startTime: e.target.value }))} /></div>
        <div><label className={labelCls}>To</label><input type="time" className={inputCls} value={f.endTime} onChange={e => setF(s => ({ ...s, endTime: e.target.value }))} /></div>
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Done</button>
        <button className={btn.primary} onClick={add} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} Add to plan</button></div>
    </Modal>
  )
}
