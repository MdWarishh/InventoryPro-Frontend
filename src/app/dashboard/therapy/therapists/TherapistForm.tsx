'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { PayModel, Therapist } from '@/types/therapy.types'
import { MODEL_LABEL, Modal, btn, inputCls, labelCls, thisMonth } from '../_components/ui'
import { useMasters, useOneBranch } from '../_components/hooks'

export function TherapistForm({ therapist, onClose, onSaved }: { therapist?: Therapist | null; onClose: () => void; onSaved: (t: Therapist) => void }) {
  const { hasPermission } = useAuth()
  const { branchId, setBranchId, branches, isSuperAdmin } = useOneBranch()
  const { types } = useMasters()
  const canPay = hasPermission('PAYROLL', 'canEdit') && !therapist
  const [f, setF] = useState({
    name: therapist?.name ?? '', phone: therapist?.phone ?? '', qualification: therapist?.qualification ?? '', rciRegNo: therapist?.rciRegNo ?? '',
    experienceYears: therapist?.experienceYears?.toString() ?? '', joinedOn: therapist?.joinedOn?.slice(0, 10) ?? '', workingHours: therapist?.workingHours ?? '',
    status: therapist?.status ?? 'ACTIVE',
  })
  const [therapyIds, setTherapyIds] = useState<string[]>(therapist?.therapies.map(t => t.therapyType.id) ?? [])
  const [aliases, setAliases] = useState<string[]>([])
  const [aliasInput, setAliasInput] = useState('')
  const [pay, setPay] = useState({ model: 'PERCENTAGE' as PayModel, sharePercent: '', fixedMonthly: '', flatPerSession: '', hybridBase: '', hybridTargetSessions: '', hybridSharePercent: '' })
  const [saving, setSaving] = useState(false)
  const [savedAliases, setSavedAliases] = useState(therapist?.aliases ?? [])
  useEffect(() => { if (therapist) therapyApi.therapist(therapist.id).then(t => setSavedAliases(t.aliases ?? [])).catch(() => {}) }, [therapist])
  const set = (k: keyof typeof f, v: string) => setF(s => ({ ...s, [k]: v }))
  const addAlias = () => { const a = aliasInput.trim(); if (a && !aliases.includes(a)) setAliases([...aliases, a]); setAliasInput('') }

  const save = async () => {
    if (!f.name.trim()) return toast.error('Name is required')
    setSaving(true)
    try {
      const body: Record<string, unknown> = {
        ...f, experienceYears: f.experienceYears ? Number(f.experienceYears) : null, joinedOn: f.joinedOn || null,
        therapyTypeIds: therapyIds, aliases: aliasInput.trim() ? [...aliases, aliasInput.trim()] : aliases,
      }
      if (isSuperAdmin && !therapist) body.branchId = branchId
      if (canPay && (pay.sharePercent || pay.fixedMonthly || pay.flatPerSession || pay.hybridBase)) {
        body.payTerms = { ...pay, effectiveFrom: `${thisMonth()}-01` }
      }
      const t = therapist ? await therapyApi.updateTherapist(therapist.id, body) : await therapyApi.createTherapist(body)
      toast.success(therapist ? 'Therapist updated' : `Therapist added · ${t.code}`)
      onSaved(t)
    } catch (e) { toast.error(apiError(e, 'Could not save')) } finally { setSaving(false) }
  }
  const removeAlias = async (aliasId: string) => {
    if (!therapist) return
    try { await therapyApi.removeAlias(therapist.id, aliasId); toast.success('Alias removed'); setSavedAliases(a => a.filter(x => x.id !== aliasId)) } catch (e) { toast.error(apiError(e)) }
  }

  return (
    <Modal open onClose={onClose} title={therapist ? `Edit ${therapist.name}` : 'Add therapist'} width="max-w-2xl">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div><label className={labelCls}>Name *</label><input className={inputCls} value={f.name} onChange={e => set('name', e.target.value)} placeholder="Dr. Wakas" autoFocus /></div>
        <div><label className={labelCls}>Phone</label><input className={inputCls} value={f.phone} onChange={e => set('phone', e.target.value)} inputMode="tel" /></div>
        <div><label className={labelCls}>Qualification</label><input className={inputCls} value={f.qualification} onChange={e => set('qualification', e.target.value)} placeholder="BASLP" /></div>
        <div><label className={labelCls}>RCI reg. no.</label><input className={inputCls} value={f.rciRegNo} onChange={e => set('rciRegNo', e.target.value)} /></div>
        <div><label className={labelCls}>Experience (years)</label><input type="number" min={0} className={inputCls} value={f.experienceYears} onChange={e => set('experienceYears', e.target.value)} /></div>
        <div><label className={labelCls}>Joined on</label><input type="date" className={inputCls} value={f.joinedOn} onChange={e => set('joinedOn', e.target.value)} /></div>
        <div><label className={labelCls}>Working hours</label><input className={inputCls} value={f.workingHours} onChange={e => set('workingHours', e.target.value)} placeholder="Mon–Sat · 10am–7pm" /></div>
        {therapist ? <div><label className={labelCls}>Status</label><select className={inputCls} value={f.status} onChange={e => set('status', e.target.value)}><option value="ACTIVE">Active</option><option value="INACTIVE">Inactive</option></select></div>
          : isSuperAdmin ? <div><label className={labelCls}>Branch</label><select className={inputCls} value={branchId} onChange={e => setBranchId(e.target.value)}>{branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}</select></div> : <div />}
        <div className="sm:col-span-2"><label className={labelCls}>Therapies</label>
          <div className="flex flex-wrap gap-1.5">{types.map(t => (
            <button type="button" key={t.id} onClick={() => setTherapyIds(ids => ids.includes(t.id) ? ids.filter(x => x !== t.id) : [...ids, t.id])}
              className={cn('h-8 px-3 rounded-full text-xs font-medium border', therapyIds.includes(t.id) ? 'bg-violet-600 border-violet-600 text-white' : 'border-zinc-200 dark:border-zinc-700')}>{t.name}</button>
          ))}</div></div>
        <div className="sm:col-span-2"><label className={labelCls}>Names used in the Google Sheet (aliases)</label>
          <div className="flex flex-wrap gap-1.5 mb-1.5">
            {savedAliases.map(a => <span key={a.id} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-xs">{a.alias}<button aria-label="Remove alias" onClick={() => removeAlias(a.id)}><X className="w-3 h-3" /></button></span>)}
            {aliases.map(a => <span key={a} className="inline-flex items-center gap-1 h-7 px-2.5 rounded-full bg-violet-50 dark:bg-violet-950/40 text-xs">{a}<button aria-label="Remove alias" onClick={() => setAliases(aliases.filter(x => x !== a))}><X className="w-3 h-3" /></button></span>)}
          </div>
          <div className="flex gap-2"><input className={inputCls} value={aliasInput} onChange={e => setAliasInput(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addAlias() } }} placeholder="Dr. Wakas ( Speech Therapist )" />
            <button type="button" className={btn.outline} onClick={addAlias}>Add</button></div>
          <p className="text-xs text-zinc-500 mt-1">Extra spaces and capital letters are ignored when matching.</p></div>
        {canPay && (
          <div className="sm:col-span-2 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3 grid grid-cols-2 gap-2">
            <p className="col-span-2 text-xs font-semibold text-zinc-600">Pay terms (from {thisMonth()}) — can be changed later in Staff Salary</p>
            <select className={inputCls} value={pay.model} onChange={e => setPay({ ...pay, model: e.target.value as PayModel })}>{(Object.keys(MODEL_LABEL) as PayModel[]).map(m => <option key={m} value={m}>{MODEL_LABEL[m]}</option>)}</select>
            {pay.model === 'PERCENTAGE' && <input inputMode="decimal" className={inputCls} placeholder="Share % (e.g. 70)" value={pay.sharePercent} onChange={e => setPay({ ...pay, sharePercent: e.target.value })} />}
            {pay.model === 'FIXED' && <input inputMode="decimal" className={inputCls} placeholder="Monthly ₹" value={pay.fixedMonthly} onChange={e => setPay({ ...pay, fixedMonthly: e.target.value })} />}
            {pay.model === 'PER_SESSION_FLAT' && <input inputMode="decimal" className={inputCls} placeholder="₹ per session" value={pay.flatPerSession} onChange={e => setPay({ ...pay, flatPerSession: e.target.value })} />}
            {pay.model === 'HYBRID' && <>
              <input inputMode="decimal" className={inputCls} placeholder="Base ₹ / month" value={pay.hybridBase} onChange={e => setPay({ ...pay, hybridBase: e.target.value })} />
              <input type="number" className={inputCls} placeholder="Target sessions" value={pay.hybridTargetSessions} onChange={e => setPay({ ...pay, hybridTargetSessions: e.target.value })} />
              <input inputMode="decimal" className={inputCls} placeholder="% after target" value={pay.hybridSharePercent} onChange={e => setPay({ ...pay, hybridSharePercent: e.target.value })} />
            </>}
          </div>
        )}
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button>
        <button className={btn.primary} onClick={save} disabled={saving}>{saving && <Loader2 className="w-4 h-4 animate-spin" />} {therapist ? 'Save changes' : 'Add therapist'}</button></div>
    </Modal>
  )
}
