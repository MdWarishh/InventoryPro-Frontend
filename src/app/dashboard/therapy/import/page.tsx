'use client'

import { useMemo, useRef, useState } from 'react'
import { toast } from 'sonner'
import { AlertTriangle, CheckCircle2, FileUp, Loader2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import { therapyApi, apiError } from '@/services/therapy.service'
import type { ImportAnalysis, ImportResult } from '@/types/therapy.types'
import { Kpi, PageTitle, btn, card, fmtDate, inputCls, labelCls, monthLabel, td, th } from '../_components/ui'
import { useOneBranch } from '../_components/hooks'

type Row = Record<string, unknown>
const BATCH = 300

export default function TherapyImportPage() {
  const { user, hasPermission } = useAuth()
  const isAdmin = user?.role === 'SUPER_ADMIN' || user?.role === 'BRANCH_ADMIN'
  const { branchId, setBranchId, branches, isSuperAdmin } = useOneBranch()
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<Row[]>([])
  const [dateOrder, setDateOrder] = useState<'DMY' | 'MDY'>('DMY')
  const [a, setA] = useState<ImportAnalysis | null>(null)
  const [busy, setBusy] = useState(false)
  const [therapistMap, setTherapistMap] = useState<Record<string, string>>({})
  const [therapyMap, setTherapyMap] = useState<Record<string, string>>({})
  const [childMap, setChildMap] = useState<Record<string, string>>({})
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [result, setResult] = useState<ImportResult | null>(null)

  const maps = useMemo(() => ({
    therapistMap: Object.fromEntries(Object.entries(therapistMap).filter(([, v]) => v)),
    therapyMap: Object.fromEntries(Object.entries(therapyMap).filter(([, v]) => v)),
    childMap: Object.fromEntries(Object.entries(childMap).filter(([, v]) => v)),
  }), [therapistMap, therapyMap, childMap])

  if (!hasPermission('THERAPY_SETTINGS', 'canEdit') || !isAdmin) return <NoAccess page="Import from Sheet" />

  const readFile = async (f: File) => {
    setA(null); setResult(null); setFileName(f.name)
    try {
      const XLSX = await import('xlsx')
      const wb = XLSX.read(await f.arrayBuffer(), { type: 'array', raw: true })
      const ws = wb.Sheets[wb.SheetNames[0]]
      const data = XLSX.utils.sheet_to_json<Row>(ws, { defval: '', raw: true })
        .filter(r => Object.values(r).some(v => String(v ?? '').trim() !== ''))
      if (!data.length) { toast.error('No rows found in this file'); return }
      setRows(data)
      toast.success(`${data.length.toLocaleString('en-IN')} rows read`)
    } catch { toast.error('Could not read this file. Download the sheet as CSV or Excel and try again.') }
  }

  const analyse = async () => {
    if (!rows.length || !branchId) return
    setBusy(true)
    try { setA(await therapyApi.importAnalyse({ rows, branchId, dateOrder, ...maps })) }
    catch (e) { toast.error(apiError(e, 'Could not check the file')) }
    finally { setBusy(false) }
  }

  const commit = async () => {
    if (!a || !branchId) return
    if (!confirm(`Import ${a.ready.toLocaleString('en-IN')} ready rows into the ${branches.find(b => b.id === branchId)?.name ?? 'selected'} branch?\nRows already in the CRM are skipped, never doubled.`)) return
    setBusy(true); setResult(null)
    const total: ImportResult = { imported: 0, duplicates: 0, locked: 0, skipped: 0, errors: [], childrenCreated: [] }
    const cm = { ...maps.childMap }
    try {
      for (let i = 0; i < rows.length; i += BATCH) {
        setProgress({ done: i, total: rows.length })
        const r = await therapyApi.importCommit({ rows: rows.slice(i, i + BATCH), offset: i, branchId, dateOrder, ...maps, childMap: cm, final: i + BATCH >= rows.length })
        for (const c of r.childrenCreated) cm[c.raw] = c.id          // created once, reused in later batches
        total.imported += r.imported; total.duplicates += r.duplicates; total.locked += r.locked; total.skipped += r.skipped
        total.errors.push(...r.errors.slice(0, 30 - total.errors.length)); total.childrenCreated.push(...r.childrenCreated)
      }
      setProgress({ done: rows.length, total: rows.length })
      setResult(total)
      toast.success(`${total.imported.toLocaleString('en-IN')} sessions imported`)
    } catch (e) { toast.error(apiError(e, 'Import stopped')); setResult(total) }
    finally { setBusy(false) }
  }

  const needs = a ? a.unknownTherapists.filter(t => !therapistMap[t.name]).length + a.unknownTherapies.filter(t => !therapyMap[t.name]).length + a.unknownChildren.filter(c => !childMap[c.name]).length : 0
  const therapistNames = a ? [...new Set(a.perMonth.flatMap(m => Object.keys(m.byTherapist)))] : []

  return (
    <div className="space-y-5">
      <PageTitle crumb="Therapy · Settings" title="Import from Google Sheet" />

      <div className={cn(card, 'p-5 space-y-4')}>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          In Google Sheets open the Form responses and choose <b>File → Download → CSV</b> (or Excel). Columns used: Timestamp, Date, Therapist, Therapy Type, Patient Name, In Time, Out Time and Attendance (optional — blank means Present).
          Nothing is saved until you press <b>Import</b>.
        </p>
        <div className="grid sm:grid-cols-[1fr_200px_200px] gap-3 items-end">
          <div>
            <label className={labelCls}>File</label>
            <input ref={fileRef} type="file" accept=".csv,.xlsx,.xls" className="hidden" onChange={e => { const f = e.target.files?.[0]; if (f) readFile(f); e.target.value = '' }} />
            <button className={cn(btn.outline, 'w-full justify-start')} onClick={() => fileRef.current?.click()}>
              <FileUp className="w-4 h-4" /> {fileName ? `${fileName} · ${rows.length.toLocaleString('en-IN')} rows` : 'Choose CSV or Excel file'}
            </button>
          </div>
          {isSuperAdmin ? (
            <div>
              <label className={labelCls}>Branch</label>
              <select className={inputCls} value={branchId ?? ''} onChange={e => { setBranchId(e.target.value); setA(null) }}>
                {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
            </div>
          ) : <div />}
          <div>
            <label className={labelCls}>Dates in the sheet are</label>
            <select className={inputCls} value={dateOrder} onChange={e => { setDateOrder(e.target.value as 'DMY'); setA(null) }}>
              <option value="DMY">Day / Month / Year</option>
              <option value="MDY">Month / Day / Year</option>
            </select>
          </div>
        </div>
        <button className={btn.primary} disabled={!rows.length || busy || !branchId} onClick={analyse}>
          {busy && !progress ? <Loader2 className="w-4 h-4 animate-spin" /> : null} {a ? 'Check again' : 'Check file (dry run)'}
        </button>
      </div>

      {a && (
        <>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <Kpi label="Rows in file" value={a.total.toLocaleString('en-IN')} sub={a.from ? `${fmtDate(a.from)} to ${fmtDate(a.to!)}` : undefined} />
            <Kpi label="Ready to import" value={a.ready.toLocaleString('en-IN')} tone="violet" sub="All names matched" />
            <Kpi label="Needs mapping" value={String(needs)} tone={needs ? 'rose' : 'emerald'} sub="Names not yet matched" />
            <Kpi label="Bad or missing" value={(a.badDateCount + a.missing).toLocaleString('en-IN')} sub="Date unreadable or field empty — skipped" />
          </div>

          {(a.unknownTherapists.length > 0 || a.unknownTherapies.length > 0) && (
            <div className={cn(card, 'p-5 space-y-3')}>
              <h3 className="font-semibold">Match names from the sheet</h3>
              <p className="text-xs text-zinc-500">Therapist names you match here are remembered for next time.</p>
              <div className="grid md:grid-cols-2 gap-x-6 gap-y-2">
                {a.unknownTherapists.map(t => (
                  <MapRow key={'t' + t.name} label={t.name} count={t.count} kind="Therapist" value={therapistMap[t.name] ?? ''} onChange={v => setTherapistMap(m => ({ ...m, [t.name]: v }))}
                    options={a.therapists.map(x => ({ id: x.id, name: x.name }))} />
                ))}
                {a.unknownTherapies.map(t => (
                  <MapRow key={'y' + t.name} label={t.name} count={t.count} kind="Therapy" value={therapyMap[t.name] ?? ''} onChange={v => setTherapyMap(m => ({ ...m, [t.name]: v }))}
                    options={a.types.map(x => ({ id: x.id, name: x.name }))} />
                ))}
              </div>
            </div>
          )}

          {a.unknownChildren.length > 0 && (
            <div className={cn(card, 'p-5 space-y-3')}>
              <div className="flex flex-wrap items-center gap-2 justify-between">
                <h3 className="font-semibold">Children not found ({a.unknownChildren.length})</h3>
                <button className={btn.outline} onClick={() => setChildMap(m => ({ ...m, ...Object.fromEntries(a.unknownChildren.filter(c => !m[c.name] && !c.suggestions.length).map(c => [c.name, 'NEW'])) }))}>
                  Create new for all without a close match
                </button>
              </div>
              <p className="text-xs text-zinc-500">Pick the existing child if the spelling is different, or create a new child. Close spellings are shown first.</p>
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full min-w-[560px]">
                  <thead className="sticky top-0"><tr><th className={th}>Name in sheet</th><th className={cn(th, 'text-right')}>Rows</th><th className={th}>Use</th></tr></thead>
                  <tbody>
                    {a.unknownChildren.map(c => (
                      <tr key={c.name} className="border-t border-zinc-100 dark:border-zinc-800">
                        <td className={td}>
                          {c.name}
                          {c.suggestions.length > 0 && <span className="ml-2 inline-flex items-center gap-1 text-[11px] text-amber-700"><AlertTriangle className="w-3 h-3" /> possible duplicate</span>}
                        </td>
                        <td className={cn(td, 'text-right tabular-nums')}>{c.count}</td>
                        <td className={td}>
                          <select className={cn(inputCls, 'h-9')} value={childMap[c.name] ?? ''} onChange={e => setChildMap(m => ({ ...m, [c.name]: e.target.value }))}>
                            <option value="">— Skip these rows —</option>
                            <option value="NEW">+ Create new child “{c.name.trim()}”</option>
                            {c.suggestions.map(s => <option key={s.id} value={s.id}>{s.name} · {s.code}{s.parentName ? ` · ${s.parentName}` : ''}</option>)}
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {a.badDates.length > 0 && (
            <div className={cn(card, 'p-4 text-sm')}>
              <p className="font-medium text-rose-700">Dates that could not be read (first {a.badDates.length}):</p>
              <p className="text-xs text-zinc-500 mt-1">{a.badDates.map(b => `line ${b.line}: “${b.value}”`).join(' · ')}</p>
            </div>
          )}

          {a.perMonth.length > 0 && (
            <div className={cn(card, 'overflow-hidden')}>
              <div className="px-5 pt-4 pb-2"><h3 className="font-semibold">Sessions per month per therapist</h3><p className="text-xs text-zinc-500">Check these against your sheet before importing. Only matched therapists are counted.</p></div>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead><tr><th className={th}>Month</th>{therapistNames.map(n => <th key={n} className={cn(th, 'text-right')}>{n}</th>)}<th className={cn(th, 'text-right')}>Total</th></tr></thead>
                  <tbody>
                    {a.perMonth.map(m => (
                      <tr key={m.month} className="border-t border-zinc-100 dark:border-zinc-800">
                        <td className={cn(td, 'whitespace-nowrap')}>{monthLabel(m.month)}</td>
                        {therapistNames.map(n => <td key={n} className={cn(td, 'text-right tabular-nums')}>{m.byTherapist[n] ?? '—'}</td>)}
                        <td className={cn(td, 'text-right tabular-nums font-semibold')}>{m.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className={cn(card, 'p-5 flex flex-wrap items-center gap-3')}>
            <button className={btn.outline} disabled={busy} onClick={analyse}>Check again with my matches</button>
            <button className={btn.primary} disabled={busy || !a.ready && !Object.keys(maps.therapistMap).length && !Object.keys(maps.childMap).length} onClick={commit}>
              {busy && progress ? <Loader2 className="w-4 h-4 animate-spin" /> : null} Import
            </button>
            {progress && <span className="text-sm text-zinc-500 tabular-nums">{Math.min(progress.done, progress.total).toLocaleString('en-IN')} / {progress.total.toLocaleString('en-IN')} rows</span>}
            <span className="text-xs text-zinc-500 basis-full">Rows are saved as Present unless the sheet says Absent. Each session takes the child’s fee and the therapist’s share that applied on its date. Months already sent to Expenses are skipped.</span>
          </div>
        </>
      )}

      {result && (
        <div className={cn(card, 'p-5 space-y-2')}>
          <p className="font-semibold flex items-center gap-2"><CheckCircle2 className="w-5 h-5 text-emerald-600" /> Import finished</p>
          <p className="text-sm">
            <b>{result.imported.toLocaleString('en-IN')}</b> imported · {result.duplicates.toLocaleString('en-IN')} already in CRM (skipped) · {result.locked} in locked months · {result.skipped.toLocaleString('en-IN')} skipped (not matched)
            {result.childrenCreated.length > 0 && <> · {result.childrenCreated.length} new children created</>}
          </p>
          {result.errors.length > 0 && <ul className="text-xs text-rose-700 list-disc pl-5">{result.errors.map((e, i) => <li key={i}>Line {e.line}: {e.message}</li>)}</ul>}
        </div>
      )}
    </div>
  )
}

function MapRow({ label, count, kind, value, onChange, options }: { label: string; count: number; kind: string; value: string; onChange: (v: string) => void; options: { id: string; name: string }[] }) {
  return (
    <div className="grid grid-cols-[1fr_200px] gap-3 items-center py-1">
      <div className="min-w-0"><p className="text-sm truncate" title={label}>{label}</p><p className="text-[11px] text-zinc-500">{kind} · {count} rows</p></div>
      <select className={cn(inputCls, 'h-9')} value={value} onChange={e => onChange(e.target.value)}>
        <option value="">— Skip —</option>
        {options.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}
      </select>
    </div>
  )
}
