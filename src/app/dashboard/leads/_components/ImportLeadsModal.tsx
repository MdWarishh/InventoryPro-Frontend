'use client'

import { useRef, useState } from 'react'
import { FileSpreadsheet, Download, Upload, Loader2, CheckCircle2, AlertTriangle } from 'lucide-react'
import { toast } from 'sonner'
import { Modal } from '@/components/ui/Modal'
import { leadsService, apiError } from '@/services/leads.service'
import type { ImportRow, ImportResult, StageDef } from '@/types/leads.types'
import { EXCEL_COLUMNS, readLeadsFile, downloadTemplate } from './leadConfig'

interface Props {
  stages: StageDef[]
  open: boolean
  onClose: () => void
  onDone: () => void
  branchId?: string | null
}

export function ImportLeadsModal({ stages, open, onClose, onDone, branchId }: Props) {
  const fileRef = useRef<HTMLInputElement>(null)
  const [fileName, setFileName] = useState('')
  const [rows, setRows] = useState<ImportRow[]>([])
  const [unknown, setUnknown] = useState<string[]>([])
  const [check, setCheck] = useState<ImportResult | null>(null)
  const [done, setDone] = useState<ImportResult | null>(null)
  const [busy, setBusy] = useState<'' | 'read' | 'import'>('')

  const reset = () => {
    setFileName(''); setRows([]); setUnknown([]); setCheck(null); setDone(null); setBusy('')
    if (fileRef.current) fileRef.current.value = ''
  }
  const close = () => { reset(); onClose() }

  const pick = async (file?: File) => {
    if (!file) return
    reset()
    setFileName(file.name)
    setBusy('read')
    try {
      const { rows, unknownHeaders } = await readLeadsFile(file)
      if (!rows.length) { toast.error('No rows found in this file'); setBusy(''); return }
      if (!rows.some(r => r.name || r.mobile)) {
        toast.error('Could not find "Name" and "Mobile" columns. Please use the template.')
        setBusy(''); return
      }
      setRows(rows); setUnknown(unknownHeaders)
      setCheck(await leadsService.importRows(rows, { dryRun: true, branchId }))
    } catch (e) {
      toast.error(apiError(e, 'Could not read this file'))
    } finally { setBusy('') }
  }

  const runImport = async () => {
    setBusy('import')
    try {
      const res = await leadsService.importRows(rows, { branchId })
      setDone(res)
      toast.success(`${res.created} lead(s) imported`)
      onDone()
    } catch (e) {
      toast.error(apiError(e, 'Import failed'))
    } finally { setBusy('') }
  }

  const result = done ?? check
  const shown = EXCEL_COLUMNS.filter(c => rows.some(r => r[c.key])).slice(0, 7)

  return (
    <Modal open={open} onClose={close} size="xl" title="Import Leads from Excel"
      description="Upload .xlsx / .xls / .csv. Duplicate mobile numbers are skipped automatically.">
      <div className="space-y-4 max-h-[70vh] overflow-y-auto -mx-1 px-1">
        {/* Step 1 */}
        <div className="flex flex-col sm:flex-row gap-2">
          <button onClick={() => downloadTemplate(stages)}
            className="h-10 px-4 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center gap-2">
            <Download className="w-4 h-4" /> Download Template
          </button>
          <button onClick={() => fileRef.current?.click()} disabled={!!busy}
            className="flex-1 h-10 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center justify-center gap-2 disabled:opacity-60">
            {busy === 'read' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
            {fileName ? 'Choose another file' : 'Choose Excel File'}
          </button>
          <input ref={fileRef} type="file" accept=".xlsx,.xls,.csv" className="hidden" onChange={e => pick(e.target.files?.[0])} />
        </div>

        {!rows.length && !busy && (
          <div className="rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-5 text-center"
            onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); pick(e.dataTransfer.files?.[0]) }}>
            <FileSpreadsheet className="w-8 h-8 mx-auto text-emerald-600" />
            <p className="text-sm font-medium mt-2 text-zinc-700 dark:text-zinc-300">Drag your Excel file here</p>
            <p className="text-xs text-zinc-500 mt-1">Only <b>Name</b> and <b>Mobile</b> are required. Other columns:</p>
            <p className="text-[11px] text-zinc-400 mt-1">{EXCEL_COLUMNS.slice(2).map(c => c.header).join(' · ')}</p>
          </div>
        )}

        {/* Step 2: preview */}
        {rows.length > 0 && (
          <>
            <div className="flex items-center gap-2 text-sm">
              <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
              <span className="font-medium truncate">{fileName}</span>
              <span className="text-zinc-500">· {rows.length} rows</span>
            </div>
            {unknown.length > 0 && (
              <p className="text-xs text-amber-600">Ignored columns: {unknown.join(', ')}</p>
            )}

            {result && (
              <div className="grid grid-cols-3 gap-2">
                <div className="rounded-xl bg-zinc-50 dark:bg-zinc-800/50 p-3">
                  <p className="text-[11px] text-zinc-500">Rows in file</p>
                  <p className="text-lg font-bold">{result.total}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-3">
                  <p className="text-[11px] text-emerald-700">{done ? 'Imported' : 'Will import'}</p>
                  <p className="text-lg font-bold text-emerald-700">{done ? done.created : result.willImport}</p>
                </div>
                <div className="rounded-xl bg-amber-50 dark:bg-amber-950/30 p-3">
                  <p className="text-[11px] text-amber-700">Skipped</p>
                  <p className="text-lg font-bold text-amber-700">{result.skipped.length}</p>
                </div>
              </div>
            )}

            {result && result.skipped.length > 0 && (
              <div className="rounded-xl border border-amber-200 dark:border-amber-900 overflow-hidden">
                <p className="px-3 py-2 text-xs font-semibold bg-amber-50 dark:bg-amber-950/30 text-amber-800 dark:text-amber-300 inline-flex items-center gap-1.5 w-full">
                  <AlertTriangle className="w-3.5 h-3.5" /> These rows will be skipped
                </p>
                <div className="max-h-40 overflow-y-auto">
                  <table className="w-full text-xs">
                    <tbody>
                      {result.skipped.map(s => (
                        <tr key={s.row} className="border-t border-amber-100 dark:border-amber-950">
                          <td className="px-3 py-1.5 text-zinc-500 w-14">Row {s.row}</td>
                          <td className="px-2 py-1.5">{s.name || '—'}</td>
                          <td className="px-2 py-1.5 tabular-nums">{s.mobile || '—'}</td>
                          <td className="px-2 py-1.5 text-amber-700">{s.reason}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {!done && (
              <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-x-auto">
                <table className="w-full text-xs">
                  <thead className="bg-zinc-50 dark:bg-zinc-800/50">
                    <tr>
                      <th className="px-2 py-2 text-left font-medium text-zinc-500">Row</th>
                      {shown.map(c => <th key={c.key} className="px-2 py-2 text-left font-medium text-zinc-500 whitespace-nowrap">{c.header}</th>)}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice(0, 8).map(r => (
                      <tr key={r.__row} className="border-t border-zinc-100 dark:border-zinc-800">
                        <td className="px-2 py-1.5 text-zinc-400">{r.__row}</td>
                        {shown.map(c => <td key={c.key} className="px-2 py-1.5 whitespace-nowrap max-w-[160px] truncate">{r[c.key] as string}</td>)}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {rows.length > 8 && <p className="px-2 py-1.5 text-[11px] text-zinc-400 border-t border-zinc-100 dark:border-zinc-800">…and {rows.length - 8} more rows</p>}
              </div>
            )}

            {done && (
              <div className="rounded-xl bg-emerald-50 dark:bg-emerald-950/30 p-4 flex items-center gap-3">
                <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                <p className="text-sm text-emerald-800 dark:text-emerald-300"><b>{done.created}</b> leads added to the pipeline.</p>
              </div>
            )}
          </>
        )}

        <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
          <button onClick={close} className="h-9 px-4 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800">
            {done ? 'Close' : 'Cancel'}
          </button>
          {!done && (
            <button onClick={runImport} disabled={!check || !check.willImport || !!busy}
              className="h-9 px-4 rounded-lg text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 inline-flex items-center gap-2">
              {busy === 'import' && <Loader2 className="w-4 h-4 animate-spin" />}
              Import {check?.willImport ?? 0} Leads
            </button>
          )}
        </div>
      </div>
    </Modal>
  )
}
