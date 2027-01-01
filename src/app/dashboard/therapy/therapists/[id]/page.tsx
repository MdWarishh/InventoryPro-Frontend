'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { toast } from 'sonner'
import { IndianRupee, Pencil } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { TherapistProfile } from '@/types/therapy.types'
import { Bars, Empty, GOAL_META, Kpi, PageTitle, PeriodPicker, Pill, Skeleton, btn, card, fmtDate, fmtShort, initials, monthShort, td, th, useSort, useLatest } from '../../_components/ui'
import { TherapistForm } from '../TherapistForm'

export default function TherapistProfilePage() {
  const { id } = useParams<{ id: string }>()
  const { hasPermission, isSuperAdmin, isBranchAdmin } = useAuth()
  const [month, setMonth] = useState(new Date(Date.now() + 19800000).toISOString().slice(0, 7))
  const [p, setP] = useState<TherapistProfile | null>(null)
  const [err, setErr] = useState('')
  const [editing, setEditing] = useState(false)
  const latest = useLatest()
  const load = useCallback(() => { const ok = latest(); return therapyApi.therapistProfile(id, month).then(x => { if (ok()) setP(x) }).catch(e => { setErr(apiError(e, 'Could not load')); toast.error(apiError(e)) }) }, [id, month]) // eslint-disable-line react-hooks/exhaustive-deps
  const allowed = hasPermission('THERAPISTS', 'canView')
  useEffect(() => { if (allowed) load() }, [load, allowed])
  const { sorted, by } = useSort(p?.children ?? [], { key: 'sessionsMonth', dir: 'desc' })

  if (!hasPermission('THERAPISTS', 'canView')) return <NoAccess page="Therapists" />
  if (err && !p) return <div className="p-6"><Empty text={err} action={<Link className={btn.outline} href="/dashboard/therapy/therapists">Back</Link>} /></div>
  if (!p) return <div className="p-6"><Skeleton rows={10} /></div>
  const t = p.therapist
  const mixTotal = p.mix.reduce((a, m) => a + m.count, 0)

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb={<><Link href="/dashboard/therapy/therapists" className="hover:underline">Therapists</Link> › {t.name}</>} title={t.name}>
        <PeriodPicker month={month} setMonth={setMonth} showYear={false} />
        {hasPermission('PAYROLL', 'canView') && <Link href={`/dashboard/therapy/salary/therapists/${t.id}?month=${month}`} className={btn.outline}><IndianRupee className="w-4 h-4" /> Salary</Link>}
        {(isSuperAdmin || isBranchAdmin) && hasPermission('THERAPISTS', 'canEdit') && <button className={btn.outline} onClick={() => setEditing(true)}><Pencil className="w-4 h-4" /> Edit</button>}
      </PageTitle>

      <div className={cn(card, 'p-4 flex flex-col sm:flex-row gap-4 sm:items-center')}>
        <div className="h-14 w-14 rounded-full bg-violet-100 dark:bg-violet-950/50 text-violet-700 dark:text-violet-300 flex items-center justify-center text-lg font-bold shrink-0">{initials(t.name)}</div>
        <div className="flex-1">
          <div className="flex flex-wrap items-center gap-2"><h2 className="text-lg font-bold">{t.name}</h2><Pill cls="bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300">{t.code}</Pill>
            {t.therapies.map(x => <Pill key={x.therapyType.id}>{x.therapyType.name}</Pill>)}</div>
          <p className="text-sm text-zinc-500 mt-0.5">{[t.qualification, t.rciRegNo ? `RCI ${t.rciRegNo}` : null, t.experienceYears != null ? `${t.experienceYears} yrs exp.` : null, t.joinedOn ? `Joined ${fmtDate(t.joinedOn)}` : null, t.branch?.name, t.workingHours].filter(Boolean).join(' · ')}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Kpi label={`Sessions · ${monthShort(month)}`} value={p.kpis.sessionsMonth} highlight sub={`Avg ${p.kpis.avgPerDay} per working day`} />
        <Kpi label={`Sessions · ${p.year}`} value={p.kpis.sessionsYear} />
        <Kpi label="Active children" value={p.kpis.activeChildren} sub={`${p.kpis.newChildren} new this month`} />
        <Kpi label="Assessments" value={p.kpis.assessmentsMonth} sub={`${p.kpis.assessmentsYear} this year · ${p.kpis.absencesMonth} absences`} />
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_360px] gap-4 items-start">
        <div className={cn(card, 'overflow-x-auto')}>
          <h3 className="text-sm font-semibold px-4 pt-3 pb-2">Children this year</h3>
          {!p.children.length ? <Empty text="No sessions this year." /> : (
            <table className="w-full min-w-[640px]">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr>
                <th className={th}><button onClick={() => by(r => r.child.name)}>Child</button></th><th className={th}>Therapy</th>
                <th className={cn(th, 'text-right')}><button onClick={() => by('sessionsMonth')}>{monthShort(month)} ↕</button></th>
                <th className={cn(th, 'text-right')}><button onClick={() => by('sessionsYear')}>Year ↕</button></th>
                <th className={th}><button onClick={() => by('lastSession')}>Last session</button></th><th className={th}>Goal</th>
              </tr></thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {sorted.map(r => (
                  <tr key={r.child.id}>
                    <td className={td}><Link href={`/dashboard/therapy/children/${r.child.id}`} className="font-medium text-violet-700 dark:text-violet-400 hover:underline">{r.child.name}</Link><p className="text-xs text-zinc-500">{r.child.code}</p></td>
                    <td className={td}>{r.therapy}</td>
                    <td className={cn(td, 'text-right tabular-nums font-semibold')}>{r.sessionsMonth}</td>
                    <td className={cn(td, 'text-right tabular-nums')}>{r.sessionsYear}</td>
                    <td className={cn(td, 'whitespace-nowrap')}>{fmtShort(r.lastSession)}</td>
                    <td className={td}>{r.goal ? <><p className="text-sm truncate max-w-[180px]">{r.goal.title}</p><Pill cls={GOAL_META[r.goal.status].cls}>{GOAL_META[r.goal.status].label}</Pill></> : <span className="text-zinc-400">—</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
        <div className="space-y-4">
          <div className={cn(card, 'p-4')}><h3 className="text-sm font-semibold mb-3">Sessions per month · last 12 months</h3>
            <Bars data={p.perMonth.map(m => ({ label: monthShort(m.month).slice(0, 3), value: m.sessions }))} highlight={p.perMonth.findIndex(m => m.month === month)} height={120} showValues={false} /></div>
          <div className={cn(card, 'p-4')}><h3 className="text-sm font-semibold mb-3">Therapy mix · {monthShort(month)}</h3>
            {!p.mix.length ? <p className="text-sm text-zinc-500">No sessions.</p> : <ul className="space-y-2">{p.mix.map(m => (
              <li key={m.name}><div className="flex justify-between text-sm"><span>{m.name}</span><span className="tabular-nums font-medium">{m.count}</span></div>
                <div className="h-1.5 mt-1 rounded-full bg-zinc-100 dark:bg-zinc-800"><div className="h-full rounded-full bg-violet-500" style={{ width: `${(m.count / mixTotal) * 100}%` }} /></div></li>))}</ul>}
          </div>
          <div className={cn(card, 'p-4')}><h3 className="text-sm font-semibold mb-2">Assessments · {monthShort(month)}</h3>
            {!p.assessments.length ? <p className="text-sm text-zinc-500">None.</p> : <ul className="space-y-1 text-sm">{p.assessments.map((a, i) => <li key={i}>{fmtShort(a.date)} · {a.child.name} <span className="text-zinc-500">· {a.therapy}</span></li>)}</ul>}
          </div>
        </div>
      </div>
      {editing && <TherapistForm therapist={t} onClose={() => setEditing(false)} onSaved={() => { setEditing(false); load() }} />}
    </div>
  )
}
