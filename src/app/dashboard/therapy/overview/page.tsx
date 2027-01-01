'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { toast } from 'sonner'
import { Download, Search } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { Overview } from '@/types/therapy.types'
import { Bars, Empty, Kpi, PageTitle, PeriodPicker, Pill, Skeleton, btn, card, downloadXlsx, inputCls, monthLabel, monthShort, td, th, usePeriod, useLatest } from '../_components/ui'
import { useListBranch } from '../_components/hooks'

export default function OverviewPage() {
  const { hasPermission } = useAuth()
  const branchId = useListBranch()
  const { month, setMonth, period, setPeriod } = usePeriod('overview')
  const [d, setD] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(true)
  const [childQ, setChildQ] = useState('')
  const latest = useLatest()
  const allowed = ['THERAPY_SESSIONS', 'THERAPISTS', 'CHILDREN'].some(m => hasPermission(m as 'CHILDREN', 'canView'))
  useEffect(() => {
    if (!allowed) return
    setLoading(true)
    const ok = latest()
    therapyApi.overview({ month, period, branchId: branchId || undefined }).then(x => { if (ok()) setD(x) }).catch(e => toast.error(apiError(e, 'Could not load'))).finally(() => setLoading(false))
  }, [month, period, branchId, allowed]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!['THERAPY_SESSIONS', 'THERAPISTS', 'CHILDREN'].some(m => hasPermission(m as 'CHILDREN', 'canView'))) return <NoAccess page="Sessions Overview" />
  const label = period === 'year' ? month.slice(0, 4) : monthLabel(month)
  const mShort = monthShort(month)
  const children = (d?.childRows ?? []).filter(r => !childQ || r.child.name.toLowerCase().includes(childQ.toLowerCase()) || r.child.code.toLowerCase().includes(childQ.toLowerCase()))

  const exportXlsx = () => {
    if (!d) return
    downloadXlsx(`Sessions-${period === 'year' ? month.slice(0, 4) : month}.xlsx`, [
      { name: 'Therapy-wise', rows: [['Therapy', mShort, d.year], ...d.therapyRows.map(r => [r.name, r.month, r.year]), ['Total', d.totals.therapyMonth, d.totals.therapyYear]] },
      { name: 'Therapist-wise', rows: [['Therapist', 'Therapies', mShort, d.year, 'Children'], ...d.therapistRows.map(r => [r.name, r.therapies.join(', '), r.month, r.year, r.children]), ['Total', '', d.totals.therapistMonth, d.totals.therapistYear, '']] },
      { name: 'Child-wise', rows: [['Child', 'Code', 'Sessions', 'By therapist'], ...d.childRows.map(r => [r.child.name, r.child.code, r.total, r.byTherapist.map(b => `${b.name}: ${b.count}`).join(', ')]), ['Total', '', d.totals.children, '']] },
      { name: period === 'year' ? 'Per month' : 'Per day', rows: [[period === 'year' ? 'Month' : 'Date', 'Sessions'], ...d.perDay.map(p => [p.date ?? p.month ?? '', p.sessions])] },
    ])
  }

  return (
    <div className="p-4 sm:p-6 space-y-4">
      <PageTitle crumb="Therapy" title={`Sessions Overview · ${label}`}>
        <PeriodPicker month={month} setMonth={setMonth} period={period} setPeriod={setPeriod} />
        <button className={btn.outline} onClick={exportXlsx} disabled={!d}><Download className="w-4 h-4" /> Excel</button>
      </PageTitle>

      {!d ? <Skeleton rows={10} /> : <div className={cn('space-y-4 transition-opacity', loading && 'opacity-60')}>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
          <Kpi label={`Total sessions · ${label}`} value={d.kpis.totalSessions} highlight sub={period === 'month' ? `${d.kpis.totalYear} this year` : undefined} />
          <Kpi label="Active children" value={d.kpis.activeChildren} sub={`${d.kpis.newAdmissions} new admissions`} />
          <Kpi label="Assessments" value={d.kpis.assessments} sub={Object.entries(d.kpis.assessmentMix).map(([k, v]) => `${k} ${v}`).join(' · ') || undefined} />
          <Kpi label="Attendance" value={d.kpis.attendancePercent == null ? '—' : `${d.kpis.attendancePercent}%`} sub={`${d.kpis.absences} absences · ${d.kpis.packagesRenewed} renewed · ${d.kpis.needRenewal} need renewal`} />
        </div>

        <div className={cn(card, 'p-4')}>
          <h3 className="text-sm font-semibold mb-3">{period === 'year' ? `Sessions per month · ${d.year}` : `Sessions per day · ${label}`}</h3>
          <Bars height={150} showValues={period === 'year'}
            data={d.perDay.map(p => ({ label: p.month ? monthShort(p.month) : String(Number(p.date!.slice(8))), value: p.sessions, muted: p.weekday === 0 && !p.sessions }))}
            highlight={period === 'year' ? d.perDay.findIndex(p => p.month === month) : -1} />
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
          <div className={cn(card, 'overflow-x-auto')}>
            <h3 className="text-sm font-semibold px-4 pt-3 pb-2">Therapy-wise</h3>
            <table className="w-full">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Therapy</th><th className={cn(th, 'text-right')}>{mShort}</th><th className={cn(th, 'text-right')}>{d.year}</th></tr></thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {d.therapyRows.map(r => <tr key={r.id}><td className={td}>{r.name}{r.isAssessment && <Pill className="ml-1.5">Assessment</Pill>}</td><td className={cn(td, 'text-right tabular-nums font-semibold')}>{r.month}</td><td className={cn(td, 'text-right tabular-nums')}>{r.year}</td></tr>)}
              </tbody>
              <tfoot><tr className="bg-zinc-50 dark:bg-zinc-800/50 font-bold"><td className={td}>Total</td><td className={cn(td, 'text-right tabular-nums')}>{d.totals.therapyMonth}</td><td className={cn(td, 'text-right tabular-nums')}>{d.totals.therapyYear}</td></tr></tfoot>
            </table>
          </div>
          <div className={cn(card, 'overflow-x-auto')}>
            <h3 className="text-sm font-semibold px-4 pt-3 pb-2">Therapist-wise</h3>
            {!d.therapistRows.length ? <Empty text="No sessions." /> : (
              <table className="w-full min-w-[420px]">
                <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Therapist</th><th className={cn(th, 'text-right')}>{mShort}</th><th className={cn(th, 'text-right')}>{d.year}</th><th className={cn(th, 'text-right')}>Children</th></tr></thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {d.therapistRows.map(r => <tr key={r.id}><td className={td}><Link className="font-medium text-violet-700 dark:text-violet-400 hover:underline" href={`/dashboard/therapy/therapists/${r.id}`}>{r.name}</Link><p className="text-xs text-zinc-500">{r.therapies.join(' · ')}</p></td>
                    <td className={cn(td, 'text-right tabular-nums font-semibold')}>{r.month}</td><td className={cn(td, 'text-right tabular-nums')}>{r.year}</td><td className={cn(td, 'text-right tabular-nums')}>{r.children}</td></tr>)}
                </tbody>
                <tfoot><tr className="bg-zinc-50 dark:bg-zinc-800/50 font-bold"><td className={td}>Total</td><td className={cn(td, 'text-right tabular-nums')}>{d.totals.therapistMonth}</td><td className={cn(td, 'text-right tabular-nums')}>{d.totals.therapistYear}</td><td /></tr></tfoot>
              </table>
            )}
          </div>
        </div>

        <div className={cn(card, 'overflow-x-auto')}>
          <div className="flex flex-wrap items-center gap-2 px-4 pt-3 pb-2"><h3 className="text-sm font-semibold flex-1">Child-wise · {label}</h3>
            <div className="relative w-64"><Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" /><input className={cn(inputCls, 'pl-9 h-8')} placeholder="Find a child" value={childQ} onChange={e => setChildQ(e.target.value)} /></div></div>
          {!children.length ? <Empty text="No sessions." /> : (
            <table className="w-full min-w-[560px]">
              <thead className="bg-zinc-50 dark:bg-zinc-800/50"><tr><th className={th}>Child</th><th className={cn(th, 'text-right')}>Sessions</th><th className={th}>With therapist</th></tr></thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {children.map(r => <tr key={r.child.id}><td className={td}><Link className="font-medium text-violet-700 dark:text-violet-400 hover:underline" href={`/dashboard/therapy/children/${r.child.id}`}>{r.child.name}</Link><span className="text-xs text-zinc-500"> · {r.child.code}</span></td>
                  <td className={cn(td, 'text-right tabular-nums font-semibold')}>{r.total}</td><td className={cn(td, 'text-zinc-600')}>{r.byTherapist.map(b => `${b.name} ${b.count}`).join(' · ')}</td></tr>)}
              </tbody>
              {!childQ && <tfoot><tr className="bg-zinc-50 dark:bg-zinc-800/50 font-bold"><td className={td}>Total</td><td className={cn(td, 'text-right tabular-nums')}>{d.totals.children}</td><td /></tr></tfoot>}
            </table>
          )}
        </div>
      </div>}
    </div>
  )
}
