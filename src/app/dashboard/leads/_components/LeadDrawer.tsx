'use client'

import { useEffect, useState, useCallback } from 'react'
import { Phone, MessageCircle, Pencil, Trash2, Loader2, StickyNote, PhoneCall, Footprints, ArrowRight, Sparkles, RefreshCw } from 'lucide-react'
import { toast } from 'sonner'
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'
import { leadsService, apiError } from '@/services/leads.service'
import type { Lead, LeadDetail, LeadStage, LeadActivity, StageDef } from '@/types/leads.types'
import { findStage, stageStyle, fmtDate, fmtDateTime, followUpState, waLink } from './leadConfig'
import { inputCls } from './LeadFormModal'

interface Props {
  stages: StageDef[]
  leadId: string | null
  onClose: () => void
  onEdit: (lead: Lead) => void
  onDelete: (lead: Lead) => void
  onMove: (id: string, stage: LeadStage) => Promise<void> | void
  canDelete: boolean
  refreshKey: number
}

const NOTE_TYPES = [
  { key: 'CALL', label: 'Call', icon: PhoneCall },
  { key: 'WHATSAPP', label: 'WhatsApp', icon: MessageCircle },
  { key: 'VISIT', label: 'Visit', icon: Footprints },
  { key: 'NOTE', label: 'Note', icon: StickyNote },
] as const

function activityText(a: LeadActivity, stages: StageDef[]) {
  const stageOf = (k: string | null) => ({ label: findStage(stages, k).name })
  if (a.type === 'STAGE_CHANGE') {
    return (
      <span className="inline-flex items-center gap-1 flex-wrap">
        {a.fromStage && <b>{stageOf(a.fromStage).label}</b>}
        {a.fromStage && <ArrowRight className="w-3 h-3" />}
        <b>{stageOf(a.toStage).label}</b>
        {a.message && <span className="text-zinc-500">· {a.message}</span>}
      </span>
    )
  }
  if (a.type === 'CREATED') return <span>{a.message || 'Lead created'} in <b>{stageOf(a.toStage).label}</b></span>
  return <span className="whitespace-pre-wrap">{a.message}</span>
}

const ACT_ICON: Record<string, React.ElementType> = {
  CALL: PhoneCall, WHATSAPP: MessageCircle, VISIT: Footprints, NOTE: StickyNote,
  STAGE_CHANGE: ArrowRight, CREATED: Sparkles, UPDATED: RefreshCw,
}

function Row({ label, value }: { label: string; value?: React.ReactNode }) {
  if (value === undefined || value === null || value === '') return null
  return (
    <div className="flex gap-3 py-1.5 text-sm">
      <span className="w-28 shrink-0 text-zinc-500">{label}</span>
      <span className="text-zinc-900 dark:text-zinc-100 min-w-0 break-words">{value}</span>
    </div>
  )
}

export function LeadDrawer({ stages, leadId, onClose, onEdit, onDelete, onMove, canDelete, refreshKey }: Props) {
  const [lead, setLead] = useState<LeadDetail | null>(null)
  const [loading, setLoading] = useState(false)
  const [noteType, setNoteType] = useState<string>('CALL')
  const [note, setNote] = useState('')
  const [nextDate, setNextDate] = useState('')
  const [saving, setSaving] = useState(false)

  const load = useCallback(async () => {
    if (!leadId) return
    setLoading(true)
    try { setLead(await leadsService.get(leadId)) }
    catch (e) { toast.error(apiError(e, 'Could not load lead')); onClose() }
    finally { setLoading(false) }
  }, [leadId]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (leadId) { setLead(null); setNote(''); setNextDate(''); load() } }, [leadId, load])
  useEffect(() => { if (leadId && refreshKey) load() }, [refreshKey]) // eslint-disable-line react-hooks/exhaustive-deps

  const saveNote = async () => {
    if (!lead || !note.trim()) return toast.error('Write something first')
    setSaving(true)
    try {
      await leadsService.addNote(lead.id, { message: note.trim(), type: noteType, ...(nextDate ? { followUpDate: nextDate } : {}) })
      setNote(''); setNextDate('')
      toast.success('Saved')
      await load()
    } catch (e) { toast.error(apiError(e, 'Could not save')) }
    finally { setSaving(false) }
  }

  const changeStage = async (stage: LeadStage) => {
    if (!lead || stage === lead.stage) return
    await onMove(lead.id, stage)
    await load()
  }

  const fu = lead ? followUpState(lead, stages) : null

  return (
    <Sheet open={!!leadId} onOpenChange={o => { if (!o) onClose() }}>
      <SheetContent className="w-full sm:max-w-lg overflow-y-auto p-0">
        {!lead ? (
          <div className="h-full flex items-center justify-center p-10">
            <SheetTitle className="sr-only">Lead details</SheetTitle>
            {loading && <Loader2 className="w-5 h-5 animate-spin text-zinc-400" />}
          </div>
        ) : (
          <div className="flex flex-col">
            <SheetHeader className="px-5 pt-5 pb-4 border-b border-zinc-100 dark:border-zinc-800 text-left">
              <SheetTitle className="text-lg">{lead.name}</SheetTitle>
              <SheetDescription className="tabular-nums">
                {lead.mobile}{lead.altMobile ? ` · ${lead.altMobile}` : ''}
              </SheetDescription>
              <div className="flex flex-wrap gap-2 pt-2">
                <a href={`tel:${lead.mobile}`} className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-sky-50 text-sky-700 hover:bg-sky-100 dark:bg-sky-950/40 dark:text-sky-300">
                  <Phone className="w-3.5 h-3.5" /> Call
                </a>
                <a href={waLink(lead.mobile, lead.name)} target="_blank" rel="noreferrer" className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:bg-emerald-950/40 dark:text-emerald-300">
                  <MessageCircle className="w-3.5 h-3.5" /> WhatsApp
                </a>
                <button onClick={() => onEdit(lead)} className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800">
                  <Pencil className="w-3.5 h-3.5" /> Edit
                </button>
                {canDelete && (
                  <button onClick={() => onDelete(lead)} className="h-8 px-3 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 text-rose-600 border border-rose-200 hover:bg-rose-50 dark:border-rose-900 dark:hover:bg-rose-950/40">
                    <Trash2 className="w-3.5 h-3.5" /> Delete
                  </button>
                )}
              </div>
            </SheetHeader>

            {/* Stage stepper */}
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
              <p className="text-xs font-medium text-zinc-500 mb-2">Stage (click to move)</p>
              <div className="flex flex-wrap gap-1.5">
                {stages.map(s => (
                  <button key={s.key} onClick={() => changeStage(s.key)}
                    style={lead.stage === s.key ? { ...stageStyle(s.color).pill, ...stageStyle(s.color).ring } : undefined}
                    className={cn('h-7 px-2.5 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 border transition-colors',
                      lead.stage === s.key ? '' : 'border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:bg-zinc-50 dark:hover:bg-zinc-800')}>
                    <span className="w-1.5 h-1.5 rounded-full" style={stageStyle(s.color).dot} /> {s.name}
                  </button>
                ))}
              </div>
              {fu && (
                <p className={cn('mt-3 text-xs font-medium', fu === 'overdue' ? 'text-rose-600' : fu === 'today' ? 'text-amber-600' : 'text-zinc-500')}>
                  Next follow-up: {fu === 'today' ? 'Today' : fmtDate(lead.followUpDate)}{fu === 'overdue' ? ' (overdue)' : ''}
                </p>
              )}
            </div>

            {/* Details */}
            <div className="px-5 py-3 border-b border-zinc-100 dark:border-zinc-800">
              <Row label="Interested In" value={lead.interest} />
              <Row label="Source" value={lead.source} />
              <Row label="Referred By" value={lead.referredBy} />
              <Row label="Budget" value={lead.budget ? `₹${lead.budget.toLocaleString('en-IN')}` : ''} />
              <Row label="Gender / Age" value={[lead.gender, lead.age ? `${lead.age} yrs` : ''].filter(Boolean).join(' · ')} />
              <Row label="City" value={lead.city} />
              <Row label="Address" value={lead.address} />
              <Row label="Assigned To" value={lead.assignedTo?.name} />
              <Row label="Lost Reason" value={findStage(stages, lead.stage).type === 'LOST' ? lead.lostReason : ''} />
              <Row label="Notes" value={lead.notes ? <span className="whitespace-pre-wrap">{lead.notes}</span> : ''} />
              <Row label="Branch" value={lead.branch?.name} />
              <Row label="Added" value={`${fmtDate(lead.createdAt)}${lead.createdBy ? ` by ${lead.createdBy.name}` : ''}`} />
              <Row label="Converted" value={lead.convertedAt ? fmtDate(lead.convertedAt) : ''} />
            </div>

            {/* Log activity */}
            <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800 space-y-2">
              <p className="text-xs font-medium text-zinc-500">Log a call / note</p>
              <div className="flex gap-1.5">
                {NOTE_TYPES.map(t => (
                  <button key={t.key} onClick={() => setNoteType(t.key)}
                    className={cn('h-7 px-2.5 rounded-lg text-[11px] font-medium inline-flex items-center gap-1 border',
                      noteType === t.key ? 'bg-violet-600 text-white border-violet-600' : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400')}>
                    <t.icon className="w-3 h-3" /> {t.label}
                  </button>
                ))}
              </div>
              <textarea rows={2} className={cn(inputCls, 'h-auto py-2')} placeholder="What happened? e.g. Called, will come for test on Monday"
                value={note} onChange={e => setNote(e.target.value)} />
              <div className="flex items-center gap-2">
                <label className="text-xs text-zinc-500 shrink-0">Next follow-up</label>
                <input type="date" className={cn(inputCls, 'w-auto')} value={nextDate} onChange={e => setNextDate(e.target.value)} />
                <button onClick={saveNote} disabled={saving}
                  className="ml-auto h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white disabled:opacity-60 inline-flex items-center gap-2">
                  {saving && <Loader2 className="w-4 h-4 animate-spin" />} Save
                </button>
              </div>
            </div>

            {/* Timeline */}
            <div className="px-5 py-4">
              <p className="text-xs font-medium text-zinc-500 mb-3">History</p>
              <ol className="relative border-l border-zinc-200 dark:border-zinc-800 ml-2 space-y-4">
                {lead.activities.map(a => {
                  const Icon = ACT_ICON[a.type] ?? StickyNote
                  return (
                    <li key={a.id} className="ml-4">
                      <span className="absolute -left-[9px] mt-0.5 w-[18px] h-[18px] rounded-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 flex items-center justify-center">
                        <Icon className="w-2.5 h-2.5 text-violet-600" />
                      </span>
                      <div className="text-sm text-zinc-800 dark:text-zinc-200">{activityText(a, stages)}</div>
                      <p className="text-[11px] text-zinc-400 mt-0.5">{fmtDateTime(a.createdAt)}{a.user ? ` · ${a.user.name}` : ''}</p>
                    </li>
                  )
                })}
              </ol>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}
