'use client'

import { useEffect, useRef, useState } from 'react'
import { useParams, useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { ChevronLeft, Loader2, Pencil, Printer, Trash2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { ConfirmDialog } from '@/components/ui/ConfirmDialog'
import { deliveryChallanService as svc, apiError } from '@/services/deliveryChallan.service'
import type { ChallanStatus, DeliveryChallan } from '@/types/deliveryChallan.types'
import ChallanDocument, { ChallanPrintStyles } from '../_components/ChallanDocument'
import { STATUS_META, STATUSES, statusLabel, inputCls } from '../_components/challanConfig'

export default function DeliveryChallanViewPage() {
  const { id } = useParams<{ id: string }>()
  const router = useRouter()
  const search = useSearchParams()
  const { hasPermission } = useAuth()
  const canDelete = hasPermission('DELIVERY_CHALLANS', 'canDelete')
  const canEdit = hasPermission('DELIVERY_CHALLANS', 'canEdit')
  const [challan, setChallan] = useState<DeliveryChallan | null>(null)
  const [error, setError] = useState('')
  const [statusSaving, setStatusSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const autoPrinted = useRef(false)

  useEffect(() => { svc.get(id).then(setChallan).catch(e => setError(apiError(e, 'Could not load the challan'))) }, [id])

  const print = () => {
    if (!challan) return
    const prev = document.title
    document.title = challan.challanNumber
    window.print()
    document.title = prev
  }

  // "Save & Generate PDF" / list download → open the print dialog once the page is drawn.
  useEffect(() => {
    if (!challan || autoPrinted.current || search.get('print') !== '1') return
    autoPrinted.current = true
    router.replace(`/dashboard/delivery-challans/${challan.id}`, { scroll: false })
    const imgs = Array.from(document.querySelectorAll<HTMLImageElement>('.challan-document img'))
    Promise.all(imgs.map(img => (img.complete ? null : new Promise(r => { img.onload = img.onerror = r }))))
      .then(() => setTimeout(print, 300))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [challan])

  const changeStatus = async (status: ChallanStatus) => {
    if (!challan || status === challan.status) return
    setStatusSaving(true)
    try {
      const updated = await svc.setStatus(challan.id, status)
      setChallan(updated)
      toast.success(`Status: ${STATUS_META[status].label}`)
    } catch (e) { toast.error(apiError(e, 'Could not change the status')) }
    finally { setStatusSaving(false) }
  }

  const doDelete = async () => {
    if (!challan) return
    setDeleting(true)
    try {
      await svc.remove(challan.id)
      toast.success(`${challan.challanNumber} deleted`)
      router.push('/dashboard/delivery-challans')
    } catch (e) { toast.error(apiError(e, 'Could not delete')); setDeleting(false) }
  }

  if (error) return (
    <div className="p-10 text-center text-sm text-zinc-500">
      {error} · <Link href="/dashboard/delivery-challans" className="text-violet-600 hover:underline">Back to challans</Link>
    </div>
  )
  if (!challan) return <div className="p-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-zinc-400" /></div>

  const meta = STATUS_META[challan.status]

  return (
    <>
      <div className="print:hidden bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-4 sm:px-6 py-3 flex flex-wrap items-center gap-3 sticky top-0 z-20">
        <button onClick={() => router.push('/dashboard/delivery-challans')} className="inline-flex items-center gap-1 text-sm text-zinc-600 dark:text-zinc-300 hover:text-zinc-900">
          <ChevronLeft className="w-4 h-4" /> Challans
        </button>
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-base font-bold text-zinc-900 dark:text-zinc-50">{challan.challanNumber}</h1>
          <span className={cn('text-[11px] font-semibold px-2 py-0.5 rounded-full',
            challan.overdue ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300' : meta.cls)}>
            {statusLabel(challan)}
          </span>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5">
            <span className="text-xs text-zinc-500 hidden sm:inline">Status</span>
            <select className={cn(inputCls, 'w-44')} value={challan.status} disabled={statusSaving || !canEdit}
              onChange={e => changeStatus(e.target.value as ChallanStatus)}>
              {STATUSES.map(s => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
            </select>
          </div>
{canEdit && (
          <Link href={`/dashboard/delivery-challans/${challan.id}/edit`}
            className="h-9 px-3 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1.5">
            <Pencil className="w-4 h-4" /> Edit
          </Link>
          )}
          {canDelete && (
            <button onClick={() => setConfirmDelete(true)}
              className="h-9 px-3 rounded-lg text-sm font-medium border border-rose-200 dark:border-rose-900 text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center gap-1.5">
              <Trash2 className="w-4 h-4" /> <span className="hidden sm:inline">Delete</span>
            </button>
          )}
          <button onClick={print} className="h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center gap-1.5">
            <Printer className="w-4 h-4" /> Print / PDF
          </button>
        </div>
      </div>

      <div className="bg-zinc-100 dark:bg-zinc-950 print:bg-white min-h-screen py-8 print:py-0 overflow-x-auto">
        <div className="flex justify-center min-w-max px-4 print:px-0">
          <ChallanDocument challan={challan} />
        </div>
      </div>

      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title={`Delete ${challan.challanNumber}?`}
        description="The challan will be removed for good. Stock is not affected. To keep a record, set the status to Cancelled instead."
        isLoading={deleting}
        onConfirm={doDelete}
      />
      <ChallanPrintStyles />
    </>
  )
}
