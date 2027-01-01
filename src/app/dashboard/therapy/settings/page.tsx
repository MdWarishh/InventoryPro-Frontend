'use client'

import { useEffect, useState } from 'react'
import { toast } from 'sonner'
import { Loader2, Plus, Save } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Attendance, TherapySettings, TherapyType } from '@/types/therapy.types'
import { ATTENDANCE_META, ATTENDANCES, Modal, PageTitle, Pill, Skeleton, btn, card, inputCls, inr, labelCls, rupeesInput, td, th } from '../_components/ui'

const NUM: { key: keyof TherapySettings; label: string; hint: string; admin?: boolean }[] = [
  { key: 'packageAlertThreshold', label: 'Package alert at (sessions left)', hint: 'Red dot and reminder when this many or fewer are left' },
  { key: 'paymentDueDays', label: 'Payment due after (days)', hint: 'Unpaid balance older than this shows as Payment due' },
  { key: 'staffEditDays', label: 'Reception can edit (days back)', hint: '1 = today and yesterday' },
  { key: 'paidLeavesPerMonth', label: 'Paid leaves per month', hint: 'Extra paid leave is cut like unpaid', admin: true },
  { key: 'perDayDivisor', label: 'Salary ÷ days for one day', hint: 'Usually 30', admin: true },
]

export default function TherapySettingsPage() {
  const { hasPermission, isSuperAdmin } = useAuth()
  const canEdit = hasPermission('THERAPY_SETTINGS', 'canEdit')
  const [s, setS] = useState<TherapySettings | null>(null)
  const [incentive, setIncentive] = useState('')
  const [saving, setSaving] = useState(false)
  const [types, setTypes] = useState<TherapyType[]>([])
  const [editType, setEditType] = useState<TherapyType | 'new' | null>(null)
  const loadTypes = () => therapyApi.types(true).then(setTypes).catch(() => {})
  const allowed = hasPermission('THERAPY_SETTINGS', 'canView')
  useEffect(() => { if (!allowed) return; therapyApi.settings().then(x => { setS(x); setIncentive(rupeesInput(x.incentivePerAdmissionPaise)) }).catch(e => toast.error(apiError(e))); loadTypes() }, [allowed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!hasPermission('THERAPY_SETTINGS', 'canView')) return <NoAccess page="Therapy Settings" />
  if (!s) return <div className="p-6"><Skeleton rows={10} /></div>
  const set = <K extends keyof TherapySettings>(k: K, v: TherapySettings[K]) => setS(x => x && ({ ...x, [k]: v }))
  const save = async () => {
    setSaving(true)
    try {
      const body: Partial<TherapySettings> = { ...s, incentivePerAdmissionPaise: Math.round(Number(incentive || 0) * 100) }
      if (!isSuperAdmin) { delete body.paidLeavesPerMonth; delete body.perDayDivisor; delete body.incentivePerAdmissionPaise; delete body.attendanceRules }
      const x = await therapyApi.saveSettings(body); setS(x); toast.success('Settings saved')
    } catch (e) { toast.error(apiError(e)) } finally { setSaving(false) }
  }

  return (
    <div className="p-4 sm:p-6 space-y-4 max-w-5xl">
      <PageTitle crumb="Therapy" title="Therapy Settings">
        {canEdit && <button className={btn.primary} onClick={save} disabled={saving}>{saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />} Save settings</button>}
      </PageTitle>

      <div className={cn(card, 'p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4')}>
        <div><label className={labelCls}>Clinic name (in messages)</label><input className={inputCls} disabled={!canEdit} value={s.clinicName} onChange={e => set('clinicName', e.target.value)} /></div>
        <div><label className={labelCls}>Time format</label><select className={inputCls} disabled={!canEdit} value={s.timeFormat} onChange={e => set('timeFormat', e.target.value as '12h')}><option value="12h">12-hour (4:30 pm)</option><option value="24h">24-hour (16:30)</option></select></div>
        {NUM.map(n => (
          <div key={n.key}><label className={labelCls}>{n.label}</label>
            <input type="number" min={0} className={inputCls} disabled={!canEdit || (n.admin && !isSuperAdmin)} value={String(s[n.key])} onChange={e => set(n.key, Number(e.target.value) as never)} />
            <p className="text-[11px] text-zinc-500 mt-0.5">{n.hint}</p></div>
        ))}
        <div><label className={labelCls}>Incentive per admission (₹)</label><input inputMode="decimal" className={inputCls} disabled={!canEdit || !isSuperAdmin} value={incentive} onChange={e => setIncentive(e.target.value)} /><p className="text-[11px] text-zinc-500 mt-0.5">For reception / coordinators</p></div>
      </div>

      <div className={cn(card, 'overflow-x-auto')}>
        <div className="px-4 pt-3 pb-2"><h3 className="text-sm font-semibold">What each attendance does</h3><p className="text-xs text-zinc-500">Changes apply to sessions saved after the change. {!isSuperAdmin && 'Only the main admin can change these.'}</p></div>
        <table className="w-full min-w-[520px]">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Attendance</th><th className={cn(th, 'text-center')}>Uses a package session</th><th className={cn(th, 'text-center')}>Therapist paid</th><th className={cn(th, 'text-center')}>Counts as a session</th></tr></thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {ATTENDANCES.map((a: Attendance) => (
              <tr key={a}><td className={td}><Pill cls={ATTENDANCE_META[a].cls}>{ATTENDANCE_META[a].label}</Pill></td>
                {(['package', 'pay', 'session'] as const).map(k => (
                  <td key={k} className={cn(td, 'text-center')}><input type="checkbox" aria-label={`${ATTENDANCE_META[a].label} ${k}`} className="w-4 h-4 accent-violet-600" disabled={!canEdit || !isSuperAdmin}
                    checked={!!s.attendanceRules[a]?.[k]} onChange={e => set('attendanceRules', { ...s.attendanceRules, [a]: { ...s.attendanceRules[a], [k]: e.target.checked } })} /></td>
                ))}</tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={cn(card, 'p-4 space-y-4')}>
        <div><h3 className="text-sm font-semibold">WhatsApp messages</h3><p className="text-xs text-zinc-500">Fill-ins: {'{parent_name} {child_name} {therapy} {sessions_left} {total_sessions} {amount_due} {clinic_name}'}. A line with {'{amount_due}'} is hidden when nothing is due.</p></div>
        {Object.entries(s.whatsappTemplates).map(([k, t]) => (
          <div key={k}><label className={labelCls}>{t.label}</label>
            <textarea className={cn(inputCls, 'h-40 py-2 font-mono text-[13px]')} disabled={!canEdit} value={t.text} onChange={e => set('whatsappTemplates', { ...s.whatsappTemplates, [k]: { ...t, text: e.target.value } })} /></div>
        ))}
      </div>

      <div className={cn(card, 'overflow-x-auto')}>
        <div className="flex items-center justify-between px-4 pt-3 pb-2"><h3 className="text-sm font-semibold">Therapies</h3>
          {hasPermission('THERAPY_SETTINGS', 'canCreate') && <button className={cn(btn.outline, 'h-8')} onClick={() => setEditType('new')}><Plus className="w-4 h-4" /> Add therapy</button>}</div>
        <table className="w-full min-w-[620px]">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Therapy</th><th className={th}>Short</th><th className={cn(th, 'text-right')}>Default fee</th><th className={cn(th, 'text-right')}>Package sessions</th><th className={th}>Type</th><th className={th}>Status</th></tr></thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {types.map(t => (
              <tr key={t.id} className={cn(canEdit && 'cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-800/40', !t.active && 'opacity-60')} onClick={() => canEdit && setEditType(t)}>
                <td className={cn(td, 'font-medium')}>{t.name}</td><td className={td}>{t.shortName ?? '—'}</td>
                <td className={cn(td, 'text-right tabular-nums')}>{t.defaultFeePaise ? inr(t.defaultFeePaise, { decimals: 'auto' }) : '—'}</td>
                <td className={cn(td, 'text-right tabular-nums')}>{t.defaultPackageSessions || '—'}</td>
                <td className={td}>{t.isAssessment ? <Pill>Assessment</Pill> : t.isGroup ? <Pill>Group</Pill> : 'Therapy'}</td>
                <td className={td}>{t.active ? 'Active' : 'Hidden'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editType && <TypeForm type={editType === 'new' ? null : editType} onClose={() => setEditType(null)} onSaved={() => { setEditType(null); loadTypes() }} />}
    </div>
  )
}

function TypeForm({ type, onClose, onSaved }: { type: TherapyType | null; onClose: () => void; onSaved: () => void }) {
  const [f, setF] = useState({ name: type?.name ?? '', shortName: type?.shortName ?? '', defaultFee: rupeesInput(type?.defaultFeePaise ?? 0), defaultPackageSessions: String(type?.defaultPackageSessions ?? 0), isAssessment: type?.isAssessment ?? false, isGroup: type?.isGroup ?? false, active: type?.active ?? true })
  const save = async () => {
    try { if (type) await therapyApi.updateType(type.id, f); else await therapyApi.createType(f); toast.success('Saved'); onSaved() } catch (e) { toast.error(apiError(e)) }
  }
  return (
    <Modal open onClose={onClose} title={type ? `Edit ${type.name}` : 'Add therapy'}>
      <div className="grid grid-cols-2 gap-3">
        <div><label className={labelCls}>Name</label><input className={inputCls} value={f.name} onChange={e => setF({ ...f, name: e.target.value })} autoFocus /></div>
        <div><label className={labelCls}>Short name</label><input className={inputCls} value={f.shortName} onChange={e => setF({ ...f, shortName: e.target.value })} placeholder="ST" /></div>
        <div><label className={labelCls}>Default fee per session (₹)</label><input inputMode="decimal" className={inputCls} value={f.defaultFee} onChange={e => setF({ ...f, defaultFee: e.target.value })} /></div>
        <div><label className={labelCls}>Sessions in a package</label><input type="number" className={inputCls} value={f.defaultPackageSessions} onChange={e => setF({ ...f, defaultPackageSessions: e.target.value })} /></div>
        {(['isAssessment', 'isGroup', 'active'] as const).map(k => (
          <label key={k} className="flex items-center gap-2 text-sm"><input type="checkbox" className="w-4 h-4 accent-violet-600" checked={f[k]} onChange={e => setF({ ...f, [k]: e.target.checked })} />{k === 'isAssessment' ? 'Assessment (one-time)' : k === 'isGroup' ? 'Group activity' : 'Active'}</label>
        ))}
      </div>
      <div className="mt-4 flex justify-end gap-2"><button className={btn.outline} onClick={onClose}>Cancel</button><button className={btn.primary} onClick={save}>Save</button></div>
    </Modal>
  )
}
