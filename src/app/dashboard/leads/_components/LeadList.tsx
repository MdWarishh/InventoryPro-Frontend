'use client'

import { MessageCircle, Pencil, Trash2, ChevronLeft, ChevronRight, Phone } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { Lead, LeadStage, StageDef } from '@/types/leads.types'
import { findStage, stageStyle, followUpState, fmtDate, waLink } from './leadConfig'

interface Props {
  stages: StageDef[]
  leads: Lead[]
  loading: boolean
  page: number
  pages: number
  total: number
  onPage: (p: number) => void
  onOpen: (lead: Lead) => void
  onEdit: (lead: Lead) => void
  onDelete: (lead: Lead) => void
  onStage: (lead: Lead, stage: LeadStage) => void
  canDelete: boolean
  showBranch: boolean
  startIndex: number
}

export function LeadList({ stages, leads, loading, page, pages, total, onPage, onOpen, onEdit, onDelete, onStage, canDelete, showBranch, startIndex }: Props) {
  return (
    <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-zinc-50 dark:bg-zinc-800/50 text-xs text-zinc-500">
            <tr>
              <th className="px-3 py-2.5 text-left font-medium w-10">#</th>
              <th className="px-3 py-2.5 text-left font-medium">Name / Mobile</th>
              <th className="px-3 py-2.5 text-left font-medium">Interested In</th>
              <th className="px-3 py-2.5 text-left font-medium">Source</th>
              <th className="px-3 py-2.5 text-left font-medium">Stage</th>
              <th className="px-3 py-2.5 text-left font-medium">Follow-up</th>
              <th className="px-3 py-2.5 text-left font-medium">Assigned</th>
              {showBranch && <th className="px-3 py-2.5 text-left font-medium">Branch</th>}
              <th className="px-3 py-2.5 text-left font-medium">Added</th>
              <th className="px-3 py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading && !leads.length && Array.from({ length: 5 }).map((_, i) => (
              <tr key={i} className="border-t border-zinc-100 dark:border-zinc-800">
                <td colSpan={showBranch ? 10 : 9} className="px-3 py-3"><div className="h-4 rounded bg-zinc-100 dark:bg-zinc-800 animate-pulse" /></td>
              </tr>
            ))}
            {!loading && !leads.length && (
              <tr><td colSpan={showBranch ? 10 : 9} className="px-3 py-12 text-center text-sm text-zinc-400">No leads found</td></tr>
            )}
            {leads.map((l, i) => {
              const fu = followUpState(l, stages)
              const st = findStage(stages, l.stage)
              return (
                <tr key={l.id} className="border-t border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30">
                  <td className="px-3 py-2.5 text-xs text-zinc-400">{startIndex + i + 1}</td>
                  <td className="px-3 py-2.5 cursor-pointer" onClick={() => onOpen(l)}>
                    <p className="font-medium text-zinc-900 dark:text-zinc-100 hover:text-violet-600">{l.name}</p>
                    <p className="text-xs text-zinc-500 tabular-nums">{l.mobile}{l.city ? ` · ${l.city}` : ''}</p>
                  </td>
                  <td className="px-3 py-2.5 text-xs">{l.interest || <span className="text-zinc-300">—</span>}</td>
                  <td className="px-3 py-2.5 text-xs">{l.source || <span className="text-zinc-300">—</span>}</td>
                  <td className="px-3 py-2.5">
                    <select value={l.stage} onChange={e => onStage(l, e.target.value as LeadStage)}
                      style={stageStyle(st.color).head}
                      className="h-7 rounded-full pl-2 pr-6 text-[11px] font-semibold border-0 cursor-pointer focus:ring-2 focus:ring-violet-500/40">
                      {!stages.some(s => s.key === l.stage) && <option value={l.stage}>{st.name}</option>}
                      {stages.map(s => <option key={s.key} value={s.key}>{s.name}</option>)}
                    </select>
                  </td>
                  <td className="px-3 py-2.5 text-xs whitespace-nowrap">
                    {l.followUpDate ? (
                      <span className={cn(fu === 'overdue' && 'text-rose-600 font-semibold', fu === 'today' && 'text-amber-600 font-semibold')}>
                        {fu === 'today' ? 'Today' : fmtDate(l.followUpDate)}
                      </span>
                    ) : <span className="text-zinc-300">—</span>}
                  </td>
                  <td className="px-3 py-2.5 text-xs">{l.assignedTo?.name || <span className="text-zinc-300">—</span>}</td>
                  {showBranch && <td className="px-3 py-2.5 text-xs">{l.branch?.name || '—'}</td>}
                  <td className="px-3 py-2.5 text-xs text-zinc-500 whitespace-nowrap">{fmtDate(l.createdAt)}</td>
                  <td className="px-3 py-2.5">
                    <div className="flex justify-end gap-1">
                      <a href={`tel:${l.mobile}`} title="Call" className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-sky-600 hover:bg-sky-50 dark:hover:bg-sky-950/40"><Phone className="w-3.5 h-3.5" /></a>
                      <a href={waLink(l.mobile, l.name)} target="_blank" rel="noreferrer" title="WhatsApp" className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40"><MessageCircle className="w-3.5 h-3.5" /></a>
                      <button onClick={() => onEdit(l)} title="Edit" className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-violet-600 hover:bg-violet-50 dark:hover:bg-violet-950/40"><Pencil className="w-3.5 h-3.5" /></button>
                      {canDelete && <button onClick={() => onDelete(l)} title="Delete" className="h-7 w-7 rounded-md flex items-center justify-center text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40"><Trash2 className="w-3.5 h-3.5" /></button>}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <div className="flex items-center justify-between px-3 py-2.5 border-t border-zinc-100 dark:border-zinc-800 text-xs text-zinc-500">
        <span>{total} lead{total === 1 ? '' : 's'}</span>
        <div className="flex items-center gap-2">
          <button disabled={page <= 1} onClick={() => onPage(page - 1)} className="h-7 w-7 rounded-md border border-zinc-200 dark:border-zinc-700 flex items-center justify-center disabled:opacity-40"><ChevronLeft className="w-3.5 h-3.5" /></button>
          <span>Page {page} of {pages}</span>
          <button disabled={page >= pages} onClick={() => onPage(page + 1)} className="h-7 w-7 rounded-md border border-zinc-200 dark:border-zinc-700 flex items-center justify-center disabled:opacity-40"><ChevronRight className="w-3.5 h-3.5" /></button>
        </div>
      </div>
    </div>
  )
}
