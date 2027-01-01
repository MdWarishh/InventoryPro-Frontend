import type { ChallanStatus, DeliveryChallan } from '@/types/deliveryChallan.types'
import { GST_STATES } from '@/lib/gstStates'

export const inputCls =
  'w-full h-9 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-violet-500/40 focus:border-violet-500 disabled:bg-zinc-100 disabled:text-zinc-500 dark:disabled:bg-zinc-800'
export const labelCls = 'block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1'

export const CHALLAN_TYPES = ['Hearing Aid & Repair', 'Hearing Aid', 'Repair', 'Returnable', 'Non-Returnable', 'Stock Transfer', 'Demo / Trial']

export const STATUS_META: Record<ChallanStatus, { label: string; cls: string }> = {
  DRAFT:             { label: 'Draft',             cls: 'bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300' },
  IN_TRANSIT:        { label: 'In transit',        cls: 'bg-sky-100 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300' },
  AT_SERVICE_CENTRE: { label: 'At service centre', cls: 'bg-violet-100 text-violet-700 dark:bg-violet-950/50 dark:text-violet-300' },
  RECEIVED:          { label: 'Received',          cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  RETURNED:          { label: 'Returned',          cls: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' },
  CANCELLED:         { label: 'Cancelled',         cls: 'bg-zinc-200 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-400' },
}
export const STATUSES = Object.keys(STATUS_META) as ChallanStatus[]

export const inr = (n: number) => '₹' + new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n || 0)
export const num = (n: number) => new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 }).format(n || 0)

// Challan dates are date-only values (UTC midnight): format in UTC so the day never shifts.
export const fmtDate = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }) : '—'
export const fmtDateDMY = (d?: string | null) =>
  d ? new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).replace(/\//g, '-') : ''
export const toInputDate = (d?: string | null) => (d ? new Date(d).toISOString().slice(0, 10) : '')

/** Today's date in India as YYYY-MM-DD. */
export const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)

export const stateName = (code?: string | null) => GST_STATES.find(s => s.code === code)?.name ?? ''
export const placeOfSupplyText = (code?: string | null) => (code && stateName(code) ? `${stateName(code)} (${code})` : '')

// ── Amount in words (Indian system) ──────────────────────────────────────────
const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']
function n2w(n: number): string {
  if (n === 0) return 'Zero'
  if (n < 20) return ones[n]
  if (n < 100) return tens[Math.floor(n / 10)] + (n % 10 ? ' ' + ones[n % 10] : '')
  if (n < 1000) return ones[Math.floor(n / 100)] + ' Hundred' + (n % 100 ? ' ' + n2w(n % 100) : '')
  if (n < 100000) return n2w(Math.floor(n / 1000)) + ' Thousand' + (n % 1000 ? ' ' + n2w(n % 1000) : '')
  if (n < 10000000) return n2w(Math.floor(n / 100000)) + ' Lakh' + (n % 100000 ? ' ' + n2w(n % 100000) : '')
  return n2w(Math.floor(n / 10000000)) + ' Crore' + (n % 10000000 ? ' ' + n2w(n % 10000000) : '')
}
export function amountInWords(amount: number): string {
  const r = Math.floor(amount || 0)
  const p = Math.round(((amount || 0) - r) * 100)
  return n2w(r) + ' Rupees' + (p > 0 ? ' and ' + n2w(p) + ' Paise' : '') + ' Only'
}

export const itemsSummary = (c: Pick<DeliveryChallan, 'items' | 'totalQty'>) =>
  `${c.items.length} item${c.items.length === 1 ? '' : 's'} · Qty ${c.totalQty}`

export const statusLabel = (c: Pick<DeliveryChallan, 'status' | 'overdue' | 'overdueDays'>) =>
  c.overdue ? `Overdue · ${c.overdueDays} day${c.overdueDays === 1 ? '' : 's'}` : STATUS_META[c.status]?.label ?? c.status

// ── Excel export ─────────────────────────────────────────────────────────────
export async function exportChallans(rows: DeliveryChallan[]) {
  const XLSX = await import('xlsx')
  const data = rows.map(c => ({
    'DC No.': c.challanNumber,
    Branch: c.branch?.name ?? '',
    Date: fmtDateDMY(c.date),
    Type: c.type,
    Status: statusLabel(c),
    Consignee: c.consigneeName,
    'Consignee Address': c.consigneeAddress ?? '',
    'Consignee Mobile': c.consigneeMobile ?? '',
    'Consignee State': c.consigneeState ?? '',
    'Consignee GSTIN': c.consigneeGstin ?? '',
    'Shipped To': c.shipName ?? '',
    'Shipped To Address': c.shipAddress ?? '',
    'Place of Supply': placeOfSupplyText(c.placeOfSupplyCode),
    Items: c.items.map(i => `${i.productName}${i.serialNumbers ? ` (${i.serialNumbers})` : ''} × ${i.quantity}`).join('; '),
    'Total Qty': c.totalQty,
    Discount: c.totalDiscount,
    'Approx Value': c.totalValue,
    'Transporter / Courier': c.transporter ?? '',
    'Tracking No.': c.trackingNumber ?? '',
    'Return By': fmtDateDMY(c.expectedReturnDate),
    Remarks: c.remarks ?? '',
  }))
  const ws = XLSX.utils.json_to_sheet(data)
  ws['!cols'] = Object.keys(data[0] ?? {}).map(k => ({ wch: Math.max(12, Math.min(40, k.length + 4)) }))
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, 'Delivery Challans')
  XLSX.writeFile(wb, `Delivery-Challans-${todayIST()}.xlsx`)
}
