'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Therapist } from '@/types/therapy.types'
import { Empty, PageTitle, Pill, Skeleton, btn, card, initials, monthLabel, modelText, td, th, thisMonth } from '../_components/ui'
import { useListBranch } from '../_components/hooks'
import { TherapistForm } from './TherapistForm'

export default function TherapistsPage() {
  const router = useRouter()
  const { hasPermission, isSuperAdmin, isBranchAdmin } = useAuth()
  const branchId = useListBranch()
  const [list, setList] = useState<Therapist[] | null>(null)
  const [adding, setAdding] = useState(false)
  const seesPay = hasPermission('PAYROLL', 'canView')
  const canAdd = (isSuperAdmin || isBranchAdmin) && hasPermission('THERAPISTS', 'canCreate')
  const load = () => therapyApi.therapistList({ branchId: branchId || undefined, month: thisMonth() }).then(setList).catch(e => toast.error(apiError(e, 'Could not load therapists')))
  const allowed = hasPermission('THERAPISTS', 'canView')
  useEffect(() => { if (allowed) load() }, [branchId, allowed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!hasPermission('THERAPISTS', 'canView')) return <NoAccess page="Therapists" />
  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb="Therapy" title="Therapists">
        {canAdd && <button className={btn.primary} onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add therapist</button>}
      </PageTitle>
      <div className={cn(card, 'overflow-x-auto')}>
        {!list ? <Skeleton rows={6} /> : !list.length ? <Empty text="No therapists yet." action={canAdd ? <button className={btn.primary} onClick={() => setAdding(true)}><Plus className="w-4 h-4" /> Add therapist</button> : undefined} /> : (
          <table className="w-full min-w-[720px]">
            <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr>
              <th className={th}>Therapist</th><th className={th}>Therapies</th>{isSuperAdmin && <th className={th}>Branch</th>}
              <th className={cn(th, 'text-right')}>Sessions · {monthLabel(thisMonth(), false)}</th><th className={cn(th, 'text-right')}>Children</th>
              {seesPay && <th className={th}>Pay</th>}<th className={th}>Status</th>
            </tr></thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
              {list.map(t => (
                <tr key={t.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer" onClick={() => router.push(`/dashboard/therapy/therapists/${t.id}`)}>
                  <td className={td}><div className="flex items-center gap-2.5">
                    <span className="h-9 w-9 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 flex items-center justify-center text-xs font-bold shrink-0">{initials(t.name)}</span>
                    <div><Link href={`/dashboard/therapy/therapists/${t.id}`} onClick={e => e.stopPropagation()} className="font-medium text-violet-700 dark:text-violet-400 hover:underline">{t.name}</Link><p className="text-xs text-zinc-500">{t.code}{t.qualification ? ` · ${t.qualification}` : ''}</p></div>
                  </div></td>
                  <td className={td}><div className="flex flex-wrap gap-1">{t.therapies.map(x => <Pill key={x.therapyType.id}>{x.therapyType.shortName || x.therapyType.name}</Pill>)}</div></td>
                  {isSuperAdmin && <td className={td}>{t.branch?.name}</td>}
                  <td className={cn(td, 'text-right tabular-nums font-semibold')}>{t.sessionsMonth ?? 0}</td>
                  <td className={cn(td, 'text-right tabular-nums')}>{t.childrenMonth ?? 0}</td>
                  {seesPay && <td className={td}>{t.payTerms?.[0] ? modelText(t.payTerms[0]) : <span className="text-amber-600">Not set</span>}</td>}
                  <td className={td}><Pill cls={t.status === 'ACTIVE' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : undefined}>{t.status === 'ACTIVE' ? 'Active' : 'Inactive'}</Pill></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {adding && <TherapistForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load() }} />}
    </div>
  )
}
