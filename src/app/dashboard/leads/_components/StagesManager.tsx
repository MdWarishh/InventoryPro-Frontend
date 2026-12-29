'use client'

import { useEffect, useState } from 'react'
import { GripVertical, Trash2, Plus, Loader2, ChevronUp, ChevronDown, Check } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from '@/lib/utils'
import { Modal } from '@/components/ui/Modal'
import { leadsService, apiError } from '@/services/leads.service'
import type { StageDef, StageType } from '@/types/leads.types'
import { STAGE_COLORS, STAGE_TYPE_LABEL, stageStyle } from './leadConfig'
import { inputCls } from './LeadFormModal'

interface Props {
  open: boolean
  onClose: () => void
  onChanged: () => void
}

function ColorPicker({ value, onChange }: { value: string; onChange: (c: string) => void }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {STAGE_COLORS.map(c => (
        <button key={c} type="button" onClick={() => onChange(c)} title={c}
          className="w-6 h-6 rounded-full flex items-center justify-center ring-offset-2 ring-offset-white dark:ring-offset-zinc-900"
          style={{ backgroundColor: c, ...(value.toLowerCase() === c ? { boxShadow: `0 0 0 2px white, 0 0 0 4px ${c}` } : {}) }}>
          {value.toLowerCase() === c && <Check className="w-3.5 h-3.5 text-white" />}
        </button>
      ))}
      <label title="Any colour" className="w-6 h-6 rounded-full border border-dashed border-zinc-300 dark:border-zinc-600 overflow-hidden relative cursor-pointer"
        style={STAGE_COLORS.includes(value.toLowerCase()) ? undefined : { backgroundColor: value }}>
        <input type="color" value={value} onChange={e => onChange(e.target.value)} className="absolute inset-0 opacity-0 cursor-pointer" />
        {STAGE_COLORS.includes(value.toLowerCase()) && <span className="absolute inset-0 flex items-center justify-center text-[11px] text-zinc-400">+</span>}
      </label>
    </div>
  )
}

export function StagesManager({ open, onClose, onChanged }: Props) {
  const [stages, setStages] = useState<StageDef[]>([])
  const [loading, setLoading] = useState(false)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [names, setNames] = useState<Record<string, string>>({})
  const [colorOpen, setColorOpen] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<{ id: string; moveTo: string } | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [overId, setOverId] = useState<string | null>(null)
  const [newName, setNewName] = useState('')
  const [newColor, setNewColor] = useState(STAGE_COLORS[10])
  const [newType, setNewType] = useState<StageType>('OPEN')
  const [adding, setAdding] = useState(false)

  const load = async () => {
    setLoading(true)
    try {
      const list = await leadsService.stages()
      setStages(list)
      setNames(Object.fromEntries(list.map(s => [s.id, s.name])))
    } catch (e) { toast.error(apiError(e, 'Could not load stages')) }
    finally { setLoading(false) }
  }

  useEffect(() => {
    if (open) { load(); setDeleting(null); setColorOpen(null); setNewName('') }
  }, [open])

  const save = async (s: StageDef, body: { name?: string; color?: string; type?: StageType }) => {
    setBusyId(s.id)
    try {
      const updated = await leadsService.updateStage(s.id, body)
      setStages(list => list.map(x => (x.id === s.id ? { ...x, ...updated } : x)))
      setNames(n => ({ ...n, [s.id]: updated.name }))
      onChanged()
    } catch (e) {
      toast.error(apiError(e, 'Could not save'))
      setNames(n => ({ ...n, [s.id]: s.name }))
    } finally { setBusyId(null) }
  }

  const saveName = (s: StageDef) => {
    const name = (names[s.id] ?? '').trim()
    if (!name) { setNames(n => ({ ...n, [s.id]: s.name })); return }
    if (name !== s.name) save(s, { name })
  }

  const saveOrder = async (list: StageDef[]) => {
    const prev = stages
    setStages(list)
    try {
      await leadsService.reorderStages(list.map(s => s.id))
      onChanged()
    } catch (e) {
      toast.error(apiError(e, 'Could not save order'))
      setStages(prev)
      load()
    }
  }

  const moveBy = (id: string, dir: -1 | 1) => {
    const i = stages.findIndex(s => s.id === id)
    const j = i + dir
    if (i < 0 || j < 0 || j >= stages.length) return
    const list = [...stages]
    ;[list[i], list[j]] = [list[j], list[i]]
    saveOrder(list)
  }

  const dropOn = (targetId: string) => {
    const from = dragId
    setDragId(null); setOverId(null)
    if (!from || from === targetId) return
    const list = stages.filter(s => s.id !== from)
    const moving = stages.find(s => s.id === from)!
    const to = list.findIndex(s => s.id === targetId)
    const fromIdx = stages.findIndex(s => s.id === from)
    const toIdx = stages.findIndex(s => s.id === targetId)
    // dragging down drops after the target, dragging up drops before it
    list.splice(fromIdx < toIdx ? to + 1 : to, 0, moving)
    saveOrder(list)
  }

  const add = async () => {
    if (!newName.trim()) return toast.error('Write a stage name')
    setAdding(true)
    try {
      const s = await leadsService.createStage({ name: newName.trim(), color: newColor, type: newType })
      setStages(list => [...list, { ...s, leadCount: 0 }])
      setNames(n => ({ ...n, [s.id]: s.name }))
      setNewName(''); setNewType('OPEN')
      toast.success(`Stage "${s.name}" added`)
      onChanged()
    } catch (e) { toast.error(apiError(e, 'Could not add stage')) }
    finally { setAdding(false) }
  }

  const confirmDelete = async () => {
    if (!deleting) return
    const s = stages.find(x => x.id === deleting.id)
    if (!s) return
    if (s.leadCount && !deleting.moveTo) return toast.error('Choose where to move its leads')
    setBusyId(s.id)
    try {
      const res = await leadsService.deleteStage(s.id, s.leadCount ? deleting.moveTo : undefined)
      toast.success(res.moved ? `Stage deleted. ${res.moved} lead(s) moved to ${res.movedTo}` : 'Stage deleted')
      setDeleting(null)
      await load()
      onChanged()
    } catch (e) { toast.error(apiError(e, 'Could not delete stage')) }
    finally { setBusyId(null) }
  }

  return (
    <Modal open={open} onClose={onClose} size="xl" title="Pipeline Stages"
      description="Hold ⠿ and drag to change the order. Changes save instantly.">
      <div className="space-y-4 max-h-[72vh] overflow-y-auto overflow-x-hidden -mx-1 px-1">
        {loading && !stages.length && (
          <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-zinc-400" /></div>
        )}

        <ul className="space-y-2">
          {stages.map((s, i) => {
            const st = stageStyle(s.color)
            const isDel = deleting?.id === s.id
            return (
              <li key={s.id}
                data-stage-row={s.key}
                onDragOver={e => { if (dragId) { e.preventDefault(); if (overId !== s.id) setOverId(s.id) } }}
                onDrop={e => { e.preventDefault(); dropOn(s.id) }}
                className={cn('rounded-xl border bg-white dark:bg-zinc-900 transition-all',
                  'border-zinc-200 dark:border-zinc-800',
                  dragId === s.id && 'opacity-40',
                  overId === s.id && dragId !== s.id && 'border-violet-400 shadow-md')}>
                <div className="flex items-center gap-2 p-2">
                  <span draggable
                    onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', s.id); setDragId(s.id) }}
                    onDragEnd={() => { setDragId(null); setOverId(null) }}
                    title="Hold and drag to reorder"
                    className="h-8 w-6 flex items-center justify-center text-zinc-400 cursor-grab active:cursor-grabbing">
                    <GripVertical className="w-4 h-4" />
                  </span>
                  <button type="button" onClick={() => setColorOpen(c => (c === s.id ? null : s.id))} title="Change colour"
                    className="w-7 h-7 rounded-lg shrink-0 border border-black/5" style={st.dot} />
                  <input
                    value={names[s.id] ?? s.name}
                    onChange={e => setNames(n => ({ ...n, [s.id]: e.target.value }))}
                    onBlur={() => saveName(s)}
                    onKeyDown={e => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur() }}
                    maxLength={40}
                    className={cn(inputCls, 'flex-1 min-w-0 font-medium')}
                  />
                  <select value={s.type} onChange={e => save(s, { type: e.target.value as StageType })}
                    className={cn(inputCls, 'w-[118px] shrink-0 text-xs hidden sm:block')} title="Stage type">
                    <option value="OPEN">Normal</option>
                    <option value="WON">Won</option>
                    <option value="LOST">Lost</option>
                  </select>
                  <span title="Leads in this stage" className="text-[11px] font-semibold px-2 py-1 rounded-full shrink-0" style={st.head}>
                    {s.leadCount ?? 0}
                  </span>
                  <div className="flex flex-col">
                    <button type="button" disabled={i === 0} onClick={() => moveBy(s.id, -1)} className="h-4 w-5 flex items-center justify-center text-zinc-400 hover:text-zinc-700 disabled:opacity-20" title="Move up"><ChevronUp className="w-3.5 h-3.5" /></button>
                    <button type="button" disabled={i === stages.length - 1} onClick={() => moveBy(s.id, 1)} className="h-4 w-5 flex items-center justify-center text-zinc-400 hover:text-zinc-700 disabled:opacity-20" title="Move down"><ChevronDown className="w-3.5 h-3.5" /></button>
                  </div>
                  <button type="button" disabled={stages.length <= 1} onClick={() => setDeleting(isDel ? null : { id: s.id, moveTo: '' })} title="Delete stage"
                    className="h-8 w-8 rounded-lg flex items-center justify-center text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 disabled:opacity-30">
                    {busyId === s.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4" />}
                  </button>
                </div>

                {/* type on phones */}
                <div className="px-2 pb-2 sm:hidden">
                  <select value={s.type} onChange={e => save(s, { type: e.target.value as StageType })} className={cn(inputCls, 'text-xs')}>
                    {(Object.keys(STAGE_TYPE_LABEL) as StageType[]).map(t => <option key={t} value={t}>{STAGE_TYPE_LABEL[t]}</option>)}
                  </select>
                </div>

                {colorOpen === s.id && (
                  <div className="px-3 pb-3 pt-1 border-t border-zinc-100 dark:border-zinc-800">
                    <ColorPicker value={s.color} onChange={c => { setStages(l => l.map(x => (x.id === s.id ? { ...x, color: c } : x))); save(s, { color: c }) }} />
                  </div>
                )}

                {isDel && (
                  <div className="px-3 pb-3 pt-2 border-t border-rose-100 dark:border-rose-950 bg-rose-50/60 dark:bg-rose-950/20 rounded-b-xl space-y-2">
                    {s.leadCount ? (
                      <div className="flex flex-col sm:flex-row sm:items-center gap-2 text-xs">
                        <span className="text-rose-700 dark:text-rose-300 font-medium">{s.leadCount} lead(s) are in this stage. Move them to:</span>
                        <select value={deleting.moveTo} onChange={e => setDeleting({ id: s.id, moveTo: e.target.value })} className={cn(inputCls, 'sm:w-44 text-xs')}>
                          <option value="">Select stage</option>
                          {stages.filter(x => x.id !== s.id).map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
                        </select>
                      </div>
                    ) : (
                      <p className="text-xs text-rose-700 dark:text-rose-300 font-medium">Delete stage &quot;{s.name}&quot;? No leads are in it.</p>
                    )}
                    <div className="flex gap-2 justify-end">
                      <button type="button" onClick={() => setDeleting(null)} className="h-8 px-3 rounded-lg text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900">Cancel</button>
                      <button type="button" onClick={confirmDelete} disabled={busyId === s.id || (!!s.leadCount && !deleting.moveTo)}
                        className="h-8 px-3 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50">
                        {s.leadCount ? 'Move leads & delete' : 'Delete'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>

        {/* Add stage */}
        <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-3 space-y-3">
          <p className="text-xs font-semibold text-zinc-600 dark:text-zinc-300">Add new stage</p>
          <div className="flex flex-col sm:flex-row gap-2">
            <input value={newName} onChange={e => setNewName(e.target.value)} maxLength={40}
              onKeyDown={e => { if (e.key === 'Enter') add() }}
              placeholder="e.g. Home Visit, Demo Given, Payment Pending" className={cn(inputCls, 'flex-1')} />
            <select value={newType} onChange={e => setNewType(e.target.value as StageType)} className={cn(inputCls, 'sm:w-56')}>
              {(Object.keys(STAGE_TYPE_LABEL) as StageType[]).map(t => <option key={t} value={t}>{STAGE_TYPE_LABEL[t]}</option>)}
            </select>
          </div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            <ColorPicker value={newColor} onChange={setNewColor} />
            <button type="button" onClick={add} disabled={adding}
              className="sm:ml-auto h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center justify-center gap-1.5 disabled:opacity-60">
              {adding ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />} Add Stage
            </button>
          </div>
        </div>

        <p className="text-[11px] text-zinc-400 leading-relaxed">
          <b>Normal</b>: lead is still in progress. <b>Won</b>: counted as converted in the cards on top.
          <b> Lost</b>: asks for a reason when a lead is moved here. Stages are shared by all branches.
        </p>
      </div>
    </Modal>
  )
}
