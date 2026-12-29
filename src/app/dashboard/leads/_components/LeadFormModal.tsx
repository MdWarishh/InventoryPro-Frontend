'use client'

import { useEffect, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/ui/Modal'
import { cn } from '@/lib/utils'
import { leadsService, apiError } from '@/services/leads.service'
import type { Lead, LeadPayload, LeadStage, StageDef } from '@/types/leads.types'
import { findStage, SOURCES, INTERESTS, LOST_REASONS, ymdOf } from './leadConfig'

export const inputCls =
  'w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500'
const labelCls = 'block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1'

interface Props {
  stages: StageDef[]
  open: boolean
  onClose: () => void
  onSaved: (lead: Lead) => void
  lead?: Lead | null
  defaultStage?: LeadStage
  branchId?: string | null
  assignees: { id: string; name: string }[]
}

const empty = (stage: LeadStage = ''): LeadPayload => ({
  name: '', mobile: '', altMobile: '', gender: '', age: '', city: '', address: '',
  source: '', interest: '', referredBy: '', budget: '', notes: '', stage,
  lostReason: '', followUpDate: '', assignedToId: '',
})

export function LeadFormModal({ stages, open, onClose, onSaved, lead, defaultStage, branchId, assignees }: Props) {
  const [form, setForm] = useState<LeadPayload>(empty())
  const [saving, setSaving] = useState(false)
  const editing = !!lead

  useEffect(() => {
    if (!open) return
    if (lead) {
      setForm({
        name: lead.name, mobile: lead.mobile, altMobile: lead.altMobile ?? '', gender: lead.gender ?? '',
        age: lead.age ?? '', city: lead.city ?? '', address: lead.address ?? '', source: lead.source ?? '',
        interest: lead.interest ?? '', referredBy: lead.referredBy ?? '', budget: lead.budget ?? '',
        notes: lead.notes ?? '', stage: lead.stage, lostReason: lead.lostReason ?? '',
        followUpDate: ymdOf(lead.followUpDate), assignedToId: lead.assignedToId ?? '',
      })
    } else setForm(empty(defaultStage || stages[0]?.key || ''))
  }, [open, lead, defaultStage]) // eslint-disable-line react-hooks/exhaustive-deps

  const set = (k: keyof LeadPayload, v: string) => setForm(f => ({ ...f, [k]: v }))

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.name?.trim()) return toast.error('Name is required')
    const digits = (form.mobile ?? '').replace(/\D/g, '')
    if (digits.length < 10) return toast.error('Enter a valid 10-digit mobile number')
    setSaving(true)
    try {
      const payload: LeadPayload = { ...form, ...(!editing && branchId ? { branchId } : {}) }
      const saved = editing ? await leadsService.update(lead!.id, payload) : await leadsService.create(payload)
      toast.success(editing ? 'Lead updated' : 'Lead added')
      onSaved(saved)
      onClose()
    } catch (err) {
      toast.error(apiError(err, 'Could not save lead'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal open={open} onClose={onClose} size="xl"
      title={editing ? 'Edit Lead' : 'Add Lead'}
      description={editing ? lead?.name : 'New enquiry for the clinic'}>
      <form onSubmit={submit} className="space-y-4 max-h-[70vh] overflow-y-auto -mx-1 px-1">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={labelCls}>Name <span className="text-rose-500">*</span></label>
            <input className={inputCls} value={form.name} onChange={e => set('name', e.target.value)} placeholder="Patient / customer name" autoFocus />
          </div>
          <div>
            <label className={labelCls}>Mobile <span className="text-rose-500">*</span></label>
            <input className={inputCls} value={form.mobile} onChange={e => set('mobile', e.target.value)} placeholder="10-digit mobile" inputMode="tel" />
          </div>
          <div>
            <label className={labelCls}>Interested In</label>
            <select className={inputCls} value={form.interest} onChange={e => set('interest', e.target.value)}>
              <option value="">Select</option>
              {INTERESTS.map(i => <option key={i}>{i}</option>)}
              {form.interest && !INTERESTS.includes(form.interest) && <option>{form.interest}</option>}
            </select>
          </div>
          <div>
            <label className={labelCls}>Source</label>
            <select className={inputCls} value={form.source} onChange={e => set('source', e.target.value)}>
              <option value="">Select</option>
              {SOURCES.map(s => <option key={s}>{s}</option>)}
              {form.source && !SOURCES.includes(form.source) && <option>{form.source}</option>}
            </select>
          </div>
          <div>
            <label className={labelCls}>Stage</label>
            <select className={inputCls} value={form.stage} onChange={e => set('stage', e.target.value)}>
              {form.stage && !stages.some(s => s.key === form.stage) && <option value={form.stage}>{findStage(stages, form.stage).name}</option>}
              {stages.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Next Follow-up</label>
            <input type="date" className={inputCls} value={form.followUpDate} onChange={e => set('followUpDate', e.target.value)} />
          </div>
          {findStage(stages, form.stage).type === 'LOST' && (
            <div className="sm:col-span-2">
              <label className={labelCls}>Lost Reason</label>
              <select className={inputCls} value={form.lostReason} onChange={e => set('lostReason', e.target.value)}>
                <option value="">Select</option>
                {LOST_REASONS.map(r => <option key={r}>{r}</option>)}
                {form.lostReason && !LOST_REASONS.includes(form.lostReason) && <option>{form.lostReason}</option>}
              </select>
            </div>
          )}
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className={labelCls}>Gender</label>
            <select className={inputCls} value={form.gender} onChange={e => set('gender', e.target.value)}>
              <option value="">Select</option>
              <option>Male</option><option>Female</option><option>Other</option>
            </select>
          </div>
          <div>
            <label className={labelCls}>Age</label>
            <input type="number" min={0} max={120} className={inputCls} value={form.age} onChange={e => set('age', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Budget (₹)</label>
            <input type="number" min={0} className={inputCls} value={form.budget} onChange={e => set('budget', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Alt Mobile</label>
            <input className={inputCls} value={form.altMobile} onChange={e => set('altMobile', e.target.value)} inputMode="tel" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className={labelCls}>City / Area</label>
            <input className={inputCls} value={form.city} onChange={e => set('city', e.target.value)} />
          </div>
          <div>
            <label className={labelCls}>Referred By</label>
            <input className={inputCls} value={form.referredBy} onChange={e => set('referredBy', e.target.value)} placeholder="Doctor / patient name" />
          </div>
          <div>
            <label className={labelCls}>Assigned To</label>
            <select className={inputCls} value={form.assignedToId} onChange={e => set('assignedToId', e.target.value)}>
              <option value="">Not assigned</option>
              {assignees.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
            </select>
          </div>
        </div>

        <div>
          <label className={labelCls}>Address</label>
          <input className={inputCls} value={form.address} onChange={e => set('address', e.target.value)} />
        </div>
        <div>
          <label className={labelCls}>Notes</label>
          <textarea rows={3} className={cn(inputCls, 'h-auto py-2')} value={form.notes} onChange={e => set('notes', e.target.value)} placeholder="Problem, ear side, requirement…" />
        </div>

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <button type="button" onClick={onClose} className="h-9 px-4 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800">Cancel</button>
          <button type="submit" disabled={saving} className="h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-60 inline-flex items-center gap-2">
            {saving && <Loader2 className="w-4 h-4 animate-spin" />}
            {editing ? 'Save Changes' : 'Add Lead'}
          </button>
        </div>
      </form>
    </Modal>
  )
}
