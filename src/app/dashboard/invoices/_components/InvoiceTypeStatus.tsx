'use client'

import type { InvoiceStatus, InvoiceType } from '@/types/invoices.types'

export const isBillOfSupply = (t?: string | null) => t === 'BILL_OF_SUPPLY'

/** Print heading for an invoice. */
export const invoiceHeading = (inv: { invoiceType?: string | null; status?: string | null }) =>
  `${isBillOfSupply(inv.invoiceType) ? 'BILL OF SUPPLY' : 'TAX INVOICE'}${inv.status === 'DRAFT' ? ' (DRAFT)' : ''}`

export function InvoiceTypeSelect({ value, onChange, className }: {
  value: InvoiceType
  onChange: (v: InvoiceType) => void
  className?: string
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value as InvoiceType)} className={className}>
      <option value="TAX_INVOICE">Tax Invoice</option>
      <option value="BILL_OF_SUPPLY">Bill of Supply (no GST)</option>
    </select>
  )
}

export function InvoiceStatusSelect({ value, onChange, className, allowDraft = true }: {
  value: InvoiceStatus
  onChange: (v: InvoiceStatus) => void
  className?: string
  allowDraft?: boolean
}) {
  return (
    <select value={value} onChange={e => onChange(e.target.value as InvoiceStatus)} className={className}>
      <option value="PAID">Paid</option>
      <option value="DUE">Due (payment pending)</option>
      {allowDraft && <option value="DRAFT">Draft (no stock change)</option>}
    </select>
  )
}

const BADGE: Record<InvoiceStatus, string> = {
  PAID: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-900/20 dark:text-emerald-400 dark:border-emerald-800',
  DUE: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-900/20 dark:text-amber-400 dark:border-amber-800',
  DRAFT: 'bg-gray-100 text-gray-600 border-gray-300 dark:bg-gray-800 dark:text-gray-300 dark:border-gray-600',
}
const LABEL: Record<InvoiceStatus, string> = { PAID: 'Paid', DUE: 'Due', DRAFT: 'Draft' }

export function InvoiceStatusBadge({ status }: { status?: InvoiceStatus | string | null }) {
  const s = (status ?? 'PAID') as InvoiceStatus
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold border ${BADGE[s] ?? BADGE.PAID}`}>
      {LABEL[s] ?? s}
    </span>
  )
}

/** Short hint under the status field: what each status does. */
export function statusHint(status: InvoiceStatus) {
  if (status === 'DUE') return 'Stock goes out now; amount counts in revenue only after you mark it Paid.'
  if (status === 'DRAFT') return 'Saved only — no invoice number, no stock change until you finalise it.'
  return 'Payment received — counts in revenue now.'
}

/** Paid / Due switch shown in the dealer section of a dealer sale. */
export function PaymentStatusBox({ value, onChange }: {
  value: InvoiceStatus
  onChange: (v: InvoiceStatus) => void
}) {
  const opt = (v: InvoiceStatus, label: string, active: string) => (
    <button type="button" onClick={() => onChange(v)}
      className={`flex-1 px-3 py-2 text-sm font-medium rounded-lg border transition-colors ${value === v
        ? active
        : 'bg-white dark:bg-gray-900 text-gray-600 dark:text-gray-400 border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800'}`}>
      {label}
    </button>
  )
  return (
    <div className="mt-4 rounded-lg border border-gray-200 dark:border-gray-700 p-3">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Payment</p>
      <div className="flex gap-2">
        {opt('PAID', 'Paid', 'bg-emerald-600 text-white border-emerald-600')}
        {opt('DUE', 'Due', 'bg-amber-500 text-white border-amber-500')}
      </div>
      {value === 'DUE' && (
        <p className="mt-2 text-xs text-amber-700 dark:text-amber-400">
          Due invoice: dealer stock goes out now, but the amount is not counted in revenue until you mark it Paid.
        </p>
      )}
    </div>
  )
}

/**
 * Buttons to move an invoice forward: a draft is finalised as Due or Paid
 * (its stock goes out now); a due invoice is marked Paid.
 */
export function InvoiceStatusActions({ status, busy, onChange, compact = false }: {
  status?: InvoiceStatus | string | null
  busy?: boolean
  onChange: (next: InvoiceStatus) => void
  compact?: boolean
}) {
  const s = (status ?? 'PAID') as InvoiceStatus
  const btn = (next: InvoiceStatus, label: string, cls: string, confirmText: string) => (
    <button type="button" disabled={busy}
      onClick={e => { e.stopPropagation(); if (window.confirm(confirmText)) onChange(next) }}
      className={`${compact ? 'px-2 py-1 text-[11px]' : 'px-3 py-2 text-sm'} font-medium rounded-lg border transition-colors disabled:opacity-50 ${cls}`}>
      {label}
    </button>
  )
  const paidCls = 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-900/20'
  const dueCls = 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20'
  if (s === 'DRAFT') return (
    <span className="inline-flex gap-1.5">
      {btn('DUE', 'Finalise as Due', dueCls, 'Finalise this draft as DUE? An invoice number is given and the stock goes out now. Revenue counts only after it is marked Paid.')}
      {btn('PAID', 'Finalise as Paid', paidCls, 'Finalise this draft as PAID? An invoice number is given and the stock goes out now.')}
    </span>
  )
  if (s === 'DUE') return btn('PAID', 'Mark as Paid', paidCls, 'Payment received in full? The invoice will be marked PAID and counted in revenue.')
  return null
}
