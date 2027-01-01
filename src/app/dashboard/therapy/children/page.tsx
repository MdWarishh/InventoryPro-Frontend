'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Child } from '@/types/therapy.types'
import { CHILD_STATUS, Empty, PageTitle, Pill, Skeleton, ageOf, btn, card, fmtDate, inputCls, td, th, useLatest } from '../_components/ui'
import { useListBranch } from '../_components/hooks'
import { ChildForm } from '../_components/modals'

const STATUS_CLS = { ACTIVE: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300', ON_HOLD: 'bg-amber-100 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300', DISCHARGED: 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400' }

export default function ChildrenPage() {
  const router = useRouter()
  const { hasPermission, isSuperAdmin } = useAuth()
  const branchId = useListBranch()
  const [search, setSearch] = useState('')
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('ACTIVE')
  const [page, setPage] = useState(1)
  const [data, setData] = useState<{ items: Child[]; total: number; pages: number } | null>(null)
  const [loading, setLoading] = useState(true)
  const [adding, setAdding] = useState(false)
  const latest = useLatest()

  useEffect(() => { const t = setTimeout(() => { setQ(search); setPage(1) }, 250); return () => clearTimeout(t) }, [search])
  const allowed = hasPermission('CHILDREN', 'canView')
  useEffect(() => {
    if (!allowed) return
    setLoading(true)
    const ok = latest()
    therapyApi.children({ search: q, status, branchId: branchId || undefined, page, limit: 25 })
      .then(x => { if (ok()) setData(x) }).catch(e => toast.error(apiError(e, 'Could not load children'))).finally(() => setLoading(false))
  }, [q, status, branchId, page, allowed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!hasPermission('CHILDREN', 'canView')) return <NoAccess page="Children" />
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb="Therapy" title="Children">
        {hasPermission('CHILDREN', 'canCreate') && <button className={btn.primary} onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add child</button>}
      </PageTitle>
      <div className={cn(card, 'p-3 flex flex-col sm:flex-row gap-2')}>
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input className={cn(inputCls, 'pl-9')} placeholder="Search name, LMR code, parent or phone" value={search} onChange={e => setSearch(e.target.value)} />
        </div>
        <select className={cn(inputCls, 'sm:w-44')} value={status} onChange={e => { setStatus(e.target.value); setPage(1) }}>
          <option value="ACTIVE">Active</option><option value="ON_HOLD">On hold</option><option value="DISCHARGED">Discharged</option><option value="">All</option>
        </select>
      </div>
      <div className={cn(card, 'overflow-x-auto')}>
        {loading && !data ? <Skeleton rows={8} /> : !data?.items.length ? (
          <Empty text={q ? 'No child matches this search.' : 'No children yet.'} action={hasPermission('CHILDREN', 'canCreate') && !q ? <button className={btn.primary} onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add the first child</button> : undefined} />
        ) : (
          <table className="w-full min-w-[720px]">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr>
              <th className={th}>Child</th><th className={th}>Age</th><th className={th}>Parent</th><th className={th}>Phone</th><th className={th}>Main concern</th>
              {isSuperAdmin && <th className={th}>Branch</th>}<th className={th}>Joined</th><th className={th}>Status</th>
            </tr></thead>
            <tbody className={cn('divide-y divide-zinc-100 dark:divide-zinc-800', loading && 'opacity-60')}>
              {data.items.map(c => (
                <tr key={c.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer" onClick={() => router.push(`/dashboard/therapy/children/${c.id}`)}>
                  <td className={td}><Link href={`/dashboard/therapy/children/${c.id}`} className="font-medium text-violet-700 dark:text-violet-400 hover:underline" onClick={e => e.stopPropagation()}>{c.name}</Link><p className="text-xs text-zinc-500">{c.code}</p></td>
                  <td className={td}>{ageOf(c.dob) ?? '—'}</td>
                  <td className={td}>{c.parentName ?? '—'}</td>
                  <td className={cn(td, 'tabular-nums whitespace-nowrap')}>{c.phone ?? '—'}</td>
                  <td className={cn(td, 'max-w-[220px] truncate')}>{c.mainConcern ?? '—'}</td>
                  {isSuperAdmin && <td className={td}>{c.branch?.name}</td>}
                  <td className={cn(td, 'whitespace-nowrap')}>{fmtDate(c.joinedOn)}</td>
                  <td className={td}><Pill cls={STATUS_CLS[c.status]}>{CHILD_STATUS[c.status]}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {data && data.pages > 1 && (
        <div className="flex items-center justify-between text-sm text-zinc-500">
          <span>{data.total} children</span>
          <div className="flex gap-2"><button className={btn.outline} disabled={page <= 1} onClick={() => setPage(p => p - 1)}>Previous</button>
            <span className="self-center">Page {page} of {data.pages}</span>
            <button className={btn.outline} disabled={page >= data.pages} onClick={() => setPage(p => p + 1)}>Next</button></div>
        </div>
      )}
      {adding && <ChildForm onClose={() => setAdding(false)} onSaved={c => { setAdding(false); router.push(`/dashboard/therapy/children/${c.id}`) }} />}
    </div>
  )
}
