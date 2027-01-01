'use client'

import { useEffect, useRef, useState } from 'react'
import { Search } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { branchesService } from '@/services/branches.service'
import { therapyApi } from '@/services/therapy.service'
import type { Child, TherapyType, Therapist } from '@/types/therapy.types'
import { cn } from '@/lib/utils'
import { inputCls } from './ui'

/**
 * Branch for pages that need ONE branch (Today's Sessions, adding records).
 * Super admin: the sidebar branch, else a chosen one; others: own branch.
 */
export function useOneBranch() {
  const { user, isSuperAdmin } = useAuth()
  const { branchId: globalBranch } = useBranchFilter()
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([])
  const [chosen, setChosen] = useState<string>('')
  useEffect(() => {
    if (!isSuperAdmin) return
    branchesService.getAll().then((l: { id: string; name: string }[]) => setBranches(l.map(b => ({ id: b.id, name: b.name })))).catch(() => {})
  }, [isSuperAdmin])
  useEffect(() => { if (globalBranch) setChosen(globalBranch) }, [globalBranch])
  useEffect(() => { if (isSuperAdmin && !chosen && branches[0]) setChosen(branches[0].id) }, [isSuperAdmin, chosen, branches])
  const branchId = isSuperAdmin ? chosen : (user?.branchId ?? '')
  return { branchId, setBranchId: setChosen, branches, isSuperAdmin, branchName: isSuperAdmin ? branches.find(b => b.id === chosen)?.name : user?.branch?.name }
}

/** For list pages: super admin may see all branches (null). */
export function useListBranch() {
  const { isSuperAdmin, user } = useAuth()
  const { branchId } = useBranchFilter()
  return isSuperAdmin ? branchId : user?.branchId ?? null
}

export function useMasters(branchId?: string | null) {
  const [types, setTypes] = useState<TherapyType[]>([])
  const [therapists, setTherapists] = useState<Therapist[]>([])
  useEffect(() => { therapyApi.types().then(setTypes).catch(() => {}) }, [])
  useEffect(() => { therapyApi.therapists({ branchId: branchId || undefined, status: 'ACTIVE' }).then(setTherapists).catch(() => {}) }, [branchId])
  return { types, therapists }
}

/** Child search by name, LMR code or phone. */
export function ChildSearch({ value, onChange, branchId, inputRef, placeholder = 'Search name, LMR code or phone', autoFocus }: {
  value: Child | null; onChange: (c: Child | null) => void; branchId?: string | null; inputRef?: React.RefObject<HTMLInputElement>; placeholder?: string; autoFocus?: boolean
}) {
  const [q, setQ] = useState('')
  const [items, setItems] = useState<Child[]>([])
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const timer = useRef<ReturnType<typeof setTimeout>>()
  useEffect(() => { setQ(value ? `${value.name} · ${value.code}` : '') }, [value])
  const search = (text: string) => {
    setQ(text); setOpen(true); setHi(0)
    if (value) onChange(null)
    clearTimeout(timer.current)
    if (text.trim().length < 2) { setItems([]); return }
    timer.current = setTimeout(() => {
      therapyApi.children({ search: text, branchId: branchId || undefined, limit: 8, status: 'ACTIVE' }).then(r => setItems(r.items)).catch(() => setItems([]))
    }, 200)
  }
  const pick = (c: Child) => { onChange(c); setOpen(false) }
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
      <input ref={inputRef} autoFocus={autoFocus} className={cn(inputCls, 'pl-9')} placeholder={placeholder} value={q}
        onChange={e => search(e.target.value)} onFocus={() => q && !value && setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)}
        onKeyDown={e => {
          if (!open || !items.length) return
          if (e.key === 'ArrowDown') { e.preventDefault(); setHi(h => Math.min(items.length - 1, h + 1)) }
          if (e.key === 'ArrowUp') { e.preventDefault(); setHi(h => Math.max(0, h - 1)) }
          if (e.key === 'Enter') { e.preventDefault(); pick(items[hi]) }
        }}
        role="combobox" aria-expanded={open} aria-autocomplete="list" />
      {open && items.length > 0 && (
        <ul role="listbox" className="absolute z-30 mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg max-h-64 overflow-auto py-1">
          {items.map((c, i) => (
            <li key={c.id} role="option" aria-selected={i === hi} onMouseDown={() => pick(c)}
              className={cn('px-3 py-2 cursor-pointer text-sm', i === hi ? 'bg-violet-50 dark:bg-violet-950/40' : 'hover:bg-zinc-50 dark:hover:bg-zinc-800')}>
              <span className="font-medium text-zinc-900 dark:text-zinc-100">{c.name}</span>
              <span className="text-zinc-500"> · {c.code}{c.parentName ? ` · ${c.parentName}` : ''}{c.phone ? ` · ${c.phone}` : ''}</span>
            </li>
          ))}
        </ul>
      )}
      {open && q.trim().length >= 2 && items.length === 0 && (
        <div className="absolute z-30 mt-1 w-full rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg px-3 py-2 text-sm text-zinc-500">No child found</div>
      )}
    </div>
  )
}
