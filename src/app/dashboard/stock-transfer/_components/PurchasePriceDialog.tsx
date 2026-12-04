'use client'

import { useEffect, useState } from 'react'
import { Loader2, History, Info } from 'lucide-react'
import { toast } from 'sonner'
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { stockService, type PriceHistoryEntry } from '@/services/stock-transfer.service'

interface Props {
  open: boolean
  onClose: () => void
  onSaved?: () => void
  product: { id: string; name: string } | null
  branchId?: string
  currentPrice?: number
  currentMrp?: number
}

const todayYMD = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const fmt = (n?: number | null) =>
  n == null ? '—' : `₹${new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2 }).format(n)}`
const SOURCE_LABEL: Record<string, string> = { STOCK_IN: 'Stock in', MANUAL_EDIT: 'Price edit', STOCK_IN_EDIT: 'Record correction' }

/**
 * Set a new purchase price from an effective date onward. Past stock-ins,
 * invoices and profit figures keep the price they were recorded with.
 */
export default function PurchasePriceDialog({ open, onClose, onSaved, product, branchId, currentPrice, currentMrp }: Props) {
  const [price, setPrice] = useState('')
  const [mrp, setMrp] = useState('')
  const [effectiveFrom, setEffectiveFrom] = useState(todayYMD())
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [history, setHistory] = useState<PriceHistoryEntry[]>([])
  const [loadingHistory, setLoadingHistory] = useState(false)

  useEffect(() => {
    if (!open || !product) return
    setPrice(currentPrice != null ? String(currentPrice) : '')
    setMrp(currentMrp ? String(currentMrp) : '')
    setEffectiveFrom(todayYMD())
    setNote('')
    setLoadingHistory(true)
    stockService.getPriceHistory(product.id)
      .then(r => setHistory(r.history))
      .catch(() => setHistory([]))
      .finally(() => setLoadingHistory(false))
  }, [open, product, currentPrice, currentMrp])

  const valid = price !== '' && Number(price) >= 0 && !!effectiveFrom

  const save = async () => {
    if (!product || !valid) return
    setSaving(true)
    try {
      await stockService.setPurchasePrice({
        productId: product.id,
        purchasePrice: Number(price),
        mrp: mrp !== '' ? Number(mrp) : undefined,
        effectiveFrom,
        note: note || undefined,
        branchId,
      })
      toast.success('Purchase price updated from ' + effectiveFrom + ' onward. Past records are unchanged.')
      onSaved?.()
      onClose()
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to update price.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Edit Purchase Price</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <p className="text-sm font-medium text-foreground">{product?.name}</p>

          <div className="flex items-start gap-2 rounded-lg border border-blue-200 bg-blue-50 dark:border-blue-900 dark:bg-blue-950/30 px-3 py-2.5 text-xs text-blue-800 dark:text-blue-300">
            <Info className="w-4 h-4 mt-0.5 shrink-0" />
            The new price applies to transactions from the effective date onward. Earlier stock-ins,
            invoices and profit figures keep their original purchase price.
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>New Purchase Price (₹) <span className="text-destructive">*</span></Label>
              <Input type="number" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} />
              <p className="text-[11px] text-muted-foreground">This record: {fmt(currentPrice)}</p>
            </div>
            <div className="space-y-1.5">
              <Label>MRP (₹)</Label>
              <Input type="number" min="0" step="0.01" value={mrp} onChange={e => setMrp(e.target.value)} placeholder="unchanged" />
            </div>
            <div className="space-y-1.5">
              <Label>Effective From <span className="text-destructive">*</span></Label>
              <Input type="date" value={effectiveFrom} onChange={e => setEffectiveFrom(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Note</Label>
              <Input value={note} onChange={e => setNote(e.target.value)} placeholder="e.g. supplier revision" />
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2">
              <History className="w-3.5 h-3.5" /> Price history
            </p>
            {loadingHistory ? (
              <div className="flex items-center gap-2 text-xs text-muted-foreground py-2"><Loader2 className="w-3.5 h-3.5 animate-spin" /> Loading…</div>
            ) : history.length === 0 ? (
              <p className="text-xs text-muted-foreground py-1">No price changes recorded yet. Earlier prices remain on each stock-in record.</p>
            ) : (
              <div className="rounded-lg border border-border divide-y divide-border max-h-48 overflow-y-auto">
                {history.map(h => (
                  <div key={h.id} className="flex items-center justify-between px-3 py-2 text-xs">
                    <span className="text-muted-foreground">
                      {new Date(h.effectiveFrom).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })}
                      <span className="ml-2 text-[10px] uppercase">{SOURCE_LABEL[h.source] ?? h.source}</span>
                    </span>
                    <span className="font-semibold tabular-nums">{fmt(h.purchasePrice)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={saving}>Cancel</Button>
          <Button onClick={save} disabled={!valid || saving}>
            {saving ? <><Loader2 className="w-4 h-4 animate-spin mr-1.5" />Saving…</> : 'Save Price'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
