'use client'

import { useState, useEffect, useRef } from 'react'
import {
  History, Package, X, Plus, Loader2,
  Calendar, IndianRupee, Hash, FileText, AlertCircle, CheckCircle2, Lock,
} from 'lucide-react'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { dealersService } from '@/services/dealers.service'
import type { StockInEntry, UpdateHistoricalStockPayload } from '@/types/dealers.types'
import { toast } from 'sonner'

interface Props {
  dealerId: string
  record: StockInEntry   // normalized historical record from getStockInHistory
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

const DEFAULT_LOW_STOCK_THRESHOLD = 10

export default function EditHistoricalStockModal({ dealerId, record, open, onClose, onSuccess }: Props) {
  const isManual = !record.product?.id
  const hasSerials = (record.serialNumbers?.length ?? 0) > 0

  const [productName, setProductName] = useState(record.product?.name ?? '')
  const [date, setDate] = useState(record.date ? record.date.slice(0, 10) : '')
  const [purchasePrice, setPurchasePrice] = useState(record.purchasePrice ?? 0)
  const [dealerPurchasePrice, setDealerPurchasePrice] = useState(record.dealerPurchasePrice ?? 0)
  const [mrp, setMrp] = useState(record.mrp ?? 0)
  const [lowStockThreshold, setLowStockThreshold] = useState(record.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)
  const [notes, setNotes] = useState(record.sourceNote ?? '')
  const [quantity, setQuantity] = useState(record.quantity ?? 0)

  const [serialNumbers, setSerialNumbers] = useState<string[]>(
    (record.serialNumbers ?? []).map((s: any) => s.serialNumber)
  )
  const [serialInput, setSerialInput] = useState('')
  const serialInputRef = useRef<HTMLInputElement>(null)

  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Reset on open (in case same modal instance re-used)
  useEffect(() => {
    if (!open) return
    setProductName(record.product?.name ?? '')
    setDate(record.date ? record.date.slice(0, 10) : '')
    setPurchasePrice(record.purchasePrice ?? 0)
    setDealerPurchasePrice(record.dealerPurchasePrice ?? 0)
    setMrp(record.mrp ?? 0)
    setLowStockThreshold(record.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)
    setNotes(record.sourceNote ?? '')
    setQuantity(record.quantity ?? 0)
    setSerialNumbers((record.serialNumbers ?? []).map((s: any) => s.serialNumber))
    setSerialInput('')
    setError(null)
  }, [open, record])

  const addSerial = () => {
    const trimmed = serialInput.trim().toUpperCase()
    if (!trimmed) return
    if (serialNumbers.includes(trimmed)) { setSerialInput(''); return }
    setSerialNumbers(prev => [...prev, trimmed])
    setSerialInput('')
    serialInputRef.current?.focus()
  }

  const removeSerial = (s: string) => {
    setSerialNumbers(prev => prev.filter(x => x !== s))
  }

  const handleSerialKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') { e.preventDefault(); addSerial() }
  }

  const effectiveQuantity = hasSerials ? serialNumbers.length : quantity
  const canSubmit = !saving && productName.trim().length > 0 && effectiveQuantity > 0

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setError(null)
    setSaving(true)
    try {
      const payload: UpdateHistoricalStockPayload = {
        productName: isManual ? productName : undefined,
        date,
        purchasePrice: Number(purchasePrice) || 0,
        dealerPurchasePrice: Number(dealerPurchasePrice) || 0,
        mrp: Number(mrp) || 0,
        lowStockThreshold: Number(lowStockThreshold) || DEFAULT_LOW_STOCK_THRESHOLD,
        notes,
        ...(hasSerials
          ? { serialNumbers }
          : { quantity: Number(quantity) }),
      }
      await dealersService.updateHistoricalStock(dealerId, record.id, payload)
      toast.success('Historical stock updated.')
      onSuccess()
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to update record.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={o => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 gap-0">

        <DialogHeader className="flex-none px-6 py-5 border-b bg-muted/40 rounded-t-lg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-center justify-center shrink-0">
              <History className="w-4 h-4 text-indigo-500" />
            </div>
            <div>
              <DialogTitle className="text-base font-bold">Edit Past Stock</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Update this historical (manually added) stock record
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">

            {/* Product — locked if real product, editable if manual */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1.5">
                Product <span className="text-destructive">*</span>
                {!isManual && (
                  <span className="inline-flex items-center gap-1 text-[10px] text-muted-foreground font-normal">
                    <Lock className="w-2.5 h-2.5" /> linked to inventory
                  </span>
                )}
              </Label>
              {isManual ? (
                <Input
                  value={productName}
                  onChange={e => setProductName(e.target.value)}
                  placeholder="Product name"
                  className="h-10 text-sm"
                />
              ) : (
                <div className="flex items-center gap-2 px-3 py-2 rounded-lg bg-muted/50 border">
                  <Package className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                  <span className="text-sm font-medium text-foreground flex-1">{record.product?.name}</span>
                  {record.product?.sku && (
                    <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 h-4">{record.product.sku}</Badge>
                  )}
                </div>
              )}
            </div>

            <Separator />

            {/* Date */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Date
              </Label>
              <Input
                type="date"
                value={date}
                onChange={e => setDate(e.target.value)}
                className="h-10 text-sm max-w-[200px]"
              />
            </div>

            {/* Prices */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1">
                  <IndianRupee className="w-3 h-3" /> Purchase Price to Company
                </Label>
                <Input
                  type="number" min={0}
                  value={purchasePrice}
                  onChange={e => setPurchasePrice(Number(e.target.value))}
                  className="h-10 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1">
                  <IndianRupee className="w-3 h-3" /> Purchase Price to Dealer
                </Label>
                <Input
                  type="number" min={0}
                  value={dealerPurchasePrice}
                  onChange={e => setDealerPurchasePrice(Number(e.target.value))}
                  className="h-10 text-sm"
                />
              </div>
            </div>

            {/* MRP + Low stock threshold */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1">
                  <IndianRupee className="w-3 h-3" /> MRP
                </Label>
                <Input
                  type="number" min={0}
                  value={mrp}
                  onChange={e => setMrp(Number(e.target.value))}
                  className="h-10 text-sm"
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1">
                  <AlertCircle className="w-3 h-3" /> Low Stock Threshold
                </Label>
                <Input
                  type="number" min={0}
                  value={lowStockThreshold}
                  onChange={e => setLowStockThreshold(Number(e.target.value))}
                  className="h-10 text-sm"
                />
              </div>
            </div>

            <Separator />

            {/* Serials or Quantity */}
            {hasSerials ? (
              <div className="rounded-lg border border-border bg-muted/30 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                    <Hash className="w-4 h-4 text-primary" />
                    Serial Numbers <span className="text-destructive">*</span>
                  </div>
                  <Badge
                    variant="secondary"
                    className={cn(serialNumbers.length > 0 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' : '')}
                  >
                    {serialNumbers.length} {serialNumbers.length === 1 ? 'unit' : 'units'}
                  </Badge>
                </div>

                <div className="flex gap-2">
                  <Input
                    ref={serialInputRef}
                    placeholder={`Add serial #${serialNumbers.length + 1}…`}
                    value={serialInput}
                    onChange={e => setSerialInput(e.target.value)}
                    onKeyDown={handleSerialKeyDown}
                    className="font-mono uppercase h-9 text-sm"
                  />
                  <Button type="button" variant="secondary" onClick={addSerial} disabled={!serialInput.trim()} className="h-9 px-3 shrink-0">
                    <Plus className="w-3.5 h-3.5" />
                  </Button>
                </div>

                {serialNumbers.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {serialNumbers.map((sn, i) => (
                      <span key={sn} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-background border border-border text-xs font-mono">
                        <span className="text-muted-foreground">{i + 1}.</span>
                        {sn}
                        <button type="button" onClick={() => removeSerial(sn)} className="text-muted-foreground hover:text-destructive transition-colors">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                <p className="text-[11px] text-muted-foreground">
                  Note: serial numbers already consumed in an invoice can't be removed — the server will reject that.
                </p>
                {serialNumbers.length > 0 && (
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {serialNumbers.length} unit{serialNumbers.length > 1 ? 's' : ''} will be recorded
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label className="text-xs font-semibold flex items-center gap-1">
                  <Hash className="w-3 h-3" /> Quantity <span className="text-destructive">*</span>
                </Label>
                <Input
                  type="number" min={1}
                  value={quantity || ''}
                  onChange={e => setQuantity(Number(e.target.value))}
                  placeholder="Enter quantity"
                  className="h-10 text-sm max-w-[160px]"
                />
                <p className="text-[11px] text-muted-foreground">
                  Note: quantity can't go below units already used/invoiced — the server will reject that.
                </p>
              </div>
            )}

            <Separator />

            {/* Notes */}
            <div className="space-y-1.5">
              <Label className="text-xs font-semibold flex items-center gap-1">
                <FileText className="w-3 h-3" /> Notes
                <span className="text-muted-foreground font-normal ml-1">(optional)</span>
              </Label>
              <Textarea
                value={notes}
                onChange={e => setNotes(e.target.value)}
                rows={2}
                className="text-sm resize-none"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2.5 px-3.5 py-3 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-xs">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <DialogFooter className="flex-none px-6 py-4 border-t bg-muted/40 rounded-b-lg gap-2">
            <Button type="button" variant="outline" onClick={onClose} disabled={saving} className="h-9 text-sm">
              Cancel
            </Button>
            <Button type="submit" disabled={!canSubmit} className="h-9 text-sm gap-2 min-w-36 bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? <><Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving…</> : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}