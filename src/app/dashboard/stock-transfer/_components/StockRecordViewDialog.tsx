'use client'

import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Package, Hash } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { StockInRecord, StockOutRecord } from '@/types/stock-transfer.types'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

const serialBadgeClass = (status?: string) => {
  switch (status) {
    case 'AVAILABLE': return 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
    case 'SOLD': return 'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
    case 'TRANSFERRED': return 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
    case 'DEALER_HISTORICAL': return 'bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400'
    case 'DAMAGED': return 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
    default: return 'bg-muted text-muted-foreground'
  }
}

interface Props {
  type: 'in' | 'out'
  record: StockInRecord | StockOutRecord | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export default function StockRecordViewDialog({ type, record, open, onOpenChange }: Props) {
  if (!record) return null

  const isIn = type === 'in'
  const inRecord = record as StockInRecord
  const outRecord = record as StockOutRecord

  const productName = record.product?.name || outRecord.productName || outRecord.displayProductName || '—'
  const sku = record.product?.sku
  const brand = record.product?.brand
  const price = isIn ? inRecord.purchasePrice : outRecord.sellingPrice
  const dealerName = isIn ? inRecord.dealer?.name : (outRecord.dealerName || outRecord.dealer?.name || outRecord.invoice?.dealer?.name)
  const customerName = !isIn ? outRecord.customerName : undefined
  const invoiceNumber = !isIn ? outRecord.invoice?.invoiceNumber : undefined
  const serials = [
    ...(record.serialNumbers || []),
    ...(isIn ? (inRecord.movedSerialNumbers || []).filter(m => !(record.serialNumbers || []).some(s => s.id === m.id)) : []),
  ]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Package className="w-4 h-4 text-primary" />
            {productName}
          </DialogTitle>
          <DialogDescription className="flex items-center gap-2">
            {sku && <code className="text-xs font-mono">{sku}</code>}
            {brand && <span className="text-xs">{brand}</span>}
          </DialogDescription>
        </DialogHeader>

        <div className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <p className="text-muted-foreground text-xs">Quantity</p>
            <p className="font-medium">{record.quantity}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">{isIn ? 'Purchase Price' : 'Selling Price'}</p>
            <p className="font-medium">{fmt(price)}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Branch</p>
            <p className="font-medium">{record.branch?.name || '—'}</p>
          </div>
          <div>
            <p className="text-muted-foreground text-xs">Date</p>
            <p className="font-medium">{fmtDate(record.date)}</p>
          </div>
          {dealerName && (
            <div>
              <p className="text-muted-foreground text-xs">Dealer</p>
              <p className="font-medium">{dealerName}</p>
            </div>
          )}
          {customerName && (
            <div>
              <p className="text-muted-foreground text-xs">Customer</p>
              <p className="font-medium">{customerName}</p>
            </div>
          )}
          {invoiceNumber && (
            <div>
              <p className="text-muted-foreground text-xs">Invoice</p>
              <code className="text-xs font-mono">{invoiceNumber}</code>
            </div>
          )}
        </div>

        <div>
          <div className="flex items-center gap-1.5 mb-2">
            <Hash className="w-3.5 h-3.5 text-muted-foreground" />
            <p className="text-sm font-medium">Serial Numbers ({serials.length})</p>
          </div>
          {serials.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4 text-center border border-dashed border-border rounded-lg">
              This product doesn't have serial numbers tracked.
            </p>
          ) : (
            <ScrollArea className="h-48 rounded-lg border border-border p-2">
              <div className="flex flex-wrap gap-1.5">
                {serials.map(sn => (
                  <Badge
                    key={sn.id}
                    variant="secondary"
                    className={cn('font-mono text-xs', serialBadgeClass((sn as any).status))}
                  >
                    {sn.serialNumber}
                  </Badge>
                ))}
              </div>
            </ScrollArea>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}