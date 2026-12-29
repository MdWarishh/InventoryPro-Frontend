'use client'

import { useEffect, useRef, useState } from 'react'
import { Phone, MessageCircle, CalendarClock, Plus, MoreVertical, IndianRupee, GripVertical } from 'lucide-react'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { cn } from '@/lib/utils'
import type { Lead, LeadBoardColumn, LeadStage, StageDef } from '@/types/leads.types'
import { followUpState, fmtDate, waLink, stageStyle, findStage } from './leadConfig'

interface Props {
  stages: StageDef[]
  columns: LeadBoardColumn[]
  loading: boolean
  onOpen: (lead: Lead) => void
  onAdd: (stage: LeadStage) => void
  // place `id` into `stage` between beforeId (above) and afterId (below)
  onMove: (id: string, stage: LeadStage, beforeId?: string, afterId?: string) => void
}

const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]?.toUpperCase()).join('')

function LeadCard({ lead, stages, onOpen, onMove, dragging, onDragStart, onDragEnd }: {
  lead: Lead
  stages: StageDef[]
  onOpen: () => void
  onMove: (stage: LeadStage) => void
  dragging: boolean
  onDragStart: (e: React.DragEvent) => void
  onDragEnd: () => void
}) {
  const fu = followUpState(lead, stages)
  const lostStage = findStage(stages, lead.stage).type === 'LOST'
  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragEnd={onDragEnd}
      onClick={onOpen}
      data-lead-id={lead.id}
      className={cn(
        'group relative rounded-xl border bg-white dark:bg-zinc-900 p-3 shadow-sm cursor-grab active:cursor-grabbing select-none',
        'border-zinc-200 dark:border-zinc-800 hover:border-violet-300 hover:shadow-md transition-all',
        dragging && 'opacity-40 rotate-1',
      )}
    >
      <div className="flex items-start gap-2">
        <GripVertical className="w-3.5 h-3.5 mt-0.5 text-zinc-300 dark:text-zinc-600 shrink-0 hidden sm:block" />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">{lead.name}</p>
          <p className="text-xs text-zinc-500 tabular-nums">{lead.mobile}{lead.city ? ` · ${lead.city}` : ''}</p>
        </div>
        <DropdownMenu>
          <DropdownMenuTrigger asChild onClick={e => e.stopPropagation()}>
            <button className="h-6 w-6 -mr-1 -mt-0.5 rounded-md flex items-center justify-center text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800" aria-label="Move lead">
              <MoreVertical className="w-3.5 h-3.5" />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" onClick={e => e.stopPropagation()}>
            <DropdownMenuLabel className="text-xs">Move to</DropdownMenuLabel>
            <DropdownMenuSeparator />
            {stages.filter(s => s.key !== lead.stage).map(s => (
              <DropdownMenuItem key={s.key} onClick={() => onMove(s.key)} className="text-xs gap-2">
                <span className="w-2 h-2 rounded-full" style={stageStyle(s.color).dot} /> {s.name}
              </DropdownMenuItem>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="mt-2 flex flex-wrap gap-1">
        {lead.interest && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300">{lead.interest}</span>}
        {lead.source && <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400">{lead.source}</span>}
        {lead.budget ? <span className="text-[10px] font-medium px-1.5 py-0.5 rounded-md bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 inline-flex items-center"><IndianRupee className="w-2.5 h-2.5" />{lead.budget.toLocaleString('en-IN')}</span> : null}
      </div>

      {lostStage && lead.lostReason && <p className="mt-1.5 text-[11px] text-rose-600">{lead.lostReason}</p>}

      <div className="mt-2.5 flex items-center gap-1.5">
        {fu && (
          <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-md inline-flex items-center gap-1',
            fu === 'overdue' && 'bg-rose-50 text-rose-700 dark:bg-rose-950/40 dark:text-rose-300',
            fu === 'today' && 'bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300',
            fu === 'upcoming' && 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400')}>
            <CalendarClock className="w-3 h-3" />
            {fu === 'today' ? 'Today' : fmtDate(lead.followUpDate)}
          </span>
        )}
        <div className="ml-auto flex items-center gap-1">
          <a href={`tel:${lead.mobile}`} onClick={e => e.stopPropagation()} title="Call"
            className="h-6 w-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40">
            <Phone className="w-3.5 h-3.5" />
          </a>
          <a href={waLink(lead.mobile, lead.name)} target="_blank" rel="noreferrer" onClick={e => e.stopPropagation()} title="WhatsApp"
            className="h-6 w-6 rounded-md flex items-center justify-center text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40">
            <MessageCircle className="w-3.5 h-3.5" />
          </a>
          {lead.assignedTo && (
            <span title={lead.assignedTo.name} className="h-6 w-6 rounded-full bg-violet-100 dark:bg-violet-900/40 text-violet-700 dark:text-violet-300 text-[10px] font-bold flex items-center justify-center">
              {initials(lead.assignedTo.name)}
            </span>
          )}
        </div>
      </div>
    </div>
  )
}

export function LeadBoard({ stages, columns, loading, onOpen, onAdd, onMove }: Props) {
  const [dragId, setDragId] = useState<string | null>(null)
  const [over, setOver] = useState<{ stage: LeadStage; index: number } | null>(null)
  const listRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const boardRef = useRef<HTMLDivElement>(null)

  // Stages added / removed / reordered → show the board from its first column again
  // (scroll-snap would otherwise keep the old column in view and hide a new first one).
  const stageKeys = stages.map(s => s.key).join('|')
  useEffect(() => { boardRef.current?.scrollTo({ left: 0 }) }, [stageKeys])

  // where in the column is the pointer? → index to insert at
  const indexAt = (stage: LeadStage, clientY: number) => {
    const el = listRefs.current[stage]
    if (!el) return 0
    const cards = Array.from(el.querySelectorAll<HTMLElement>('[data-lead-id]')).filter(c => c.dataset.leadId !== dragId)
    for (let i = 0; i < cards.length; i++) {
      const r = cards[i].getBoundingClientRect()
      if (clientY < r.top + r.height / 2) return i
    }
    return cards.length
  }

  const drop = (stage: LeadStage, clientY: number) => {
    const id = dragId
    setDragId(null); setOver(null)
    if (!id) return
    const col = columns.find(c => c.stage === stage)
    const others = (col?.leads ?? []).filter(l => l.id !== id)
    const idx = indexAt(stage, clientY)
    const before = others[idx - 1]?.id
    const after = others[idx]?.id
    const current = columns.flatMap(c => c.leads).find(l => l.id === id)
    // dropped back where it was → nothing to do
    if (current?.stage === stage) {
      const orig = (col?.leads ?? []).map(l => l.id)
      const pos = orig.indexOf(id)
      if (orig[pos - 1] === before && orig[pos + 1] === after) return
    }
    onMove(id, stage, before, after)
  }

  return (
    <div ref={boardRef} className="flex gap-3 overflow-x-auto pb-3 -mx-1 px-1 snap-x">
      {stages.map(s => {
        const st = stageStyle(s.color)
        const col = columns.find(c => c.stage === s.key)
        const leads = col?.leads ?? []
        const isOver = over?.stage === s.key
        const others = leads.filter(l => l.id !== dragId)
        return (
          <div key={s.key}
            data-stage-col={s.key}
            style={isOver ? st.ring : undefined}
            className="w-[272px] shrink-0 snap-start rounded-2xl bg-zinc-100/70 dark:bg-zinc-900/60 border border-zinc-200/70 dark:border-zinc-800 flex flex-col"
            onDragOver={e => { if (!dragId) return; e.preventDefault(); e.dataTransfer.dropEffect = 'move'; const index = indexAt(s.key, e.clientY); if (over?.stage !== s.key || over.index !== index) setOver({ stage: s.key, index }) }}
            onDragLeave={e => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setOver(o => (o?.stage === s.key ? null : o)) }}
            onDrop={e => { e.preventDefault(); drop(s.key, e.clientY) }}
          >
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-t-2xl" style={st.head}>
              <span className="w-2 h-2 rounded-full shrink-0" style={st.dot} />
              <span className="text-xs font-bold uppercase tracking-wide truncate" title={s.name}>{s.name}</span>
              <span className="text-[11px] font-semibold px-1.5 rounded-full bg-white/70 dark:bg-black/20">{col?.count ?? 0}</span>
              <button onClick={() => onAdd(s.key)} title={`Add lead in ${s.name}`}
                className="ml-auto h-6 w-6 rounded-md flex items-center justify-center hover:bg-white/70 dark:hover:bg-black/20">
                <Plus className="w-3.5 h-3.5" />
              </button>
            </div>
            <div ref={el => { listRefs.current[s.key] = el }} className="p-2 space-y-2 min-h-[120px] max-h-[calc(100vh-330px)] overflow-y-auto">
              {loading && !leads.length && Array.from({ length: 2 }).map((_, i) => (
                <div key={i} className="h-20 rounded-xl bg-white/70 dark:bg-zinc-800/50 animate-pulse" />
              ))}
              {leads.map(lead => (
                <div key={lead.id}>
                  {isOver && lead.id !== dragId && over!.index === others.indexOf(lead) && <div className="h-1 rounded-full mb-2" style={st.dot} />}
                  <LeadCard
                    lead={lead}
                    stages={stages}
                    dragging={dragId === lead.id}
                    onOpen={() => onOpen(lead)}
                    onMove={stage => onMove(lead.id, stage)}
                    onDragStart={e => { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', lead.id); setDragId(lead.id) }}
                    onDragEnd={() => { setDragId(null); setOver(null) }}
                  />
                </div>
              ))}
              {isOver && over!.index >= others.length && <div className="h-1 rounded-full" style={st.dot} />}
              {!loading && !leads.length && !isOver && (
                <p className="text-[11px] text-center text-zinc-400 py-6">Drop a lead here</p>
              )}
              {col && col.count > leads.length && (
                <p className="text-[11px] text-center text-zinc-400 py-1">+{col.count - leads.length} more · use List view</p>
              )}
            </div>
            {s.type !== 'OPEN' && (
              <p className="px-3 pb-2 text-[10px] text-zinc-400">{s.type === 'WON' ? 'Counts as converted' : 'Closed / not interested'}</p>
            )}
          </div>
        )
      })}
    </div>
  )
}

