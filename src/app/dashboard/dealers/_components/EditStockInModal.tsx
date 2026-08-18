'use client'

import { useState, useEffect } from 'react'
import {
  Package, AlertCircle, Loader2, Lock,
  Hash, IndianRupee,
} from 'lucide-react'
import { productsService, branchesService } from '@/services/dealers.service'
import { dealersService } from '@/services/dealers.service'
import { serialService } from '@/services/serial.service'
import type { StockInEntry, Branch } from '@/types/dealers.types'
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogDescription, DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from '@/components/ui/select'
import { Separator } from '@/components/ui/separator'
import { toast } from 'sonner'

interface ProductOption {
  id: string
  name: string
  sku: string
  purchasePrice?: number
  sellingPrice: number
    mrp?: number
  hasSerialNumbers?: boolean
}

interface Props {
  dealerId: string
  stockIn: StockInEntry
  open: boolean
  onClose: () => void
  onSuccess: () => void
}

const DEFAULT_LOW_STOCK_THRESHOLD = 10

export default function EditStockInModal({ dealerId, stockIn, open, onClose, onSuccess }: Props) {
  const [products, setProducts] = useState<ProductOption[]>([])
  const [branches, setBranches] = useState<Branch[]>([])
  const [loadingDropdowns, setLoadingDropdowns] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const [productId, setProductId] = useState(stockIn.productId)
  const [branchId, setBranchId] = useState(stockIn.branchId)
  const [costPrice, setCostPrice] = useState(stockIn.purchasePrice)                 // Company Purchase Price
  const [dealerPurchasePrice, setDealerPurchasePrice] = useState(stockIn.dealerPurchasePrice ?? 0) // ✅ NEW
  const [mrp, setMrp] = useState(stockIn.mrp ?? 0)                                  // ✅ NEW
  const [lowStockThreshold, setLowStockThreshold] = useState(stockIn.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD) // ✅ NEW
  const [quantity, setQuantity] = useState(stockIn.quantity)
  const [referenceNo, setReferenceNo] = useState(stockIn.referenceNo ?? '')
  const [notes, setNotes] = useState(stockIn.sourceNote ?? '')

  const [branchStock, setBranchStock] = useState<number | null>(null)
  const [loadingStock, setLoadingStock] = useState(false)

  const [availableSerials, setAvailableSerials] = useState<{ id: string; serialNumber: string }[]>([])
  const [selectedSerialIds, setSelectedSerialIds] = useState<string[]>([])
  const [loadingSerials, setLoadingSerials] = useState(false)

  const soldSerials = (stockIn.serialNumbers ?? []).filter((s: any) =>
    s.status === 'SOLD' || s.dealerBillingStatus === 'BILLED'
  )
  const soldSerialIds = new Set(soldSerials.map((s: any) => s.id))
  const lockProductBranch = soldSerials.length > 0

  const selectedProduct = products.find((p) => p.id === productId)
  const isSerialProduct = selectedProduct?.hasSerialNumbers ?? false

  useEffect(() => {
    if (!open) return
    setError(null)
    setProductId(stockIn.productId)
    setBranchId(stockIn.branchId)
    setCostPrice(stockIn.purchasePrice)
    setDealerPurchasePrice(stockIn.dealerPurchasePrice ?? 0)
    setMrp(stockIn.mrp ?? 0)
    setLowStockThreshold(stockIn.lowStockThreshold ?? DEFAULT_LOW_STOCK_THRESHOLD)
    setQuantity(stockIn.quantity)
    setReferenceNo(stockIn.referenceNo ?? '')
    setNotes(stockIn.sourceNote ?? '')

    const load = async () => {
      setLoadingDropdowns(true)
      try {
        const [pRes, bRes] = await Promise.all([productsService.getAll(), branchesService.getAll()])
        setProducts(pRes.data)
        setBranches(bRes.data)
      } catch {
        setError('Failed to load products or branches')
      } finally {
        setLoadingDropdowns(false)
      }
    }
    load()
  }, [open, stockIn])

  useEffect(() => {
    if (!productId || !branchId) { setBranchStock(null); return }
    const fetch = async () => {
      setLoadingStock(true)
      try {
        const res = await productsService.getStock(productId, branchId)
        const entry = res.data.find((s: any) => s.branchId === branchId)
        setBranchStock(entry?.currentStock ?? 0)
      } catch {
        setBranchStock(null)
      } finally {
        setLoadingStock(false)
      }
    }
    fetch()
  }, [productId, branchId])

  useEffect(() => {
    if (!productId || !branchId || !isSerialProduct) {
      setAvailableSerials([])
      return
    }
    const fetch = async () => {
      setLoadingSerials(true)
      try {
        const serials = await serialService.getAvailable(productId, branchId)
        const existingSerials = (stockIn.serialNumbers ?? []).map((s: any) => ({
          id: s.id, serialNumber: s.serialNumber,
        }))
        const merged = [
          ...existingSerials,
          ...serials.filter((s: any) => !existingSerials.some(e => e.id === s.id)),
        ]
        setAvailableSerials(merged)

        const currentlyLinkedUnsold = (stockIn.serialNumbers ?? [])
          .filter((s: any) => !(s.status === 'SOLD' || s.dealerBillingStatus === 'BILLED'))
          .map((s: any) => s.id)
        setSelectedSerialIds([...soldSerialIds, ...currentlyLinkedUnsold])
      } catch {
        setAvailableSerials([])
      } finally {
        setLoadingSerials(false)
      }
    }
    fetch()
  }, [productId, branchId, isSerialProduct])

  useEffect(() => {
    if (isSerialProduct) setQuantity(selectedSerialIds.length || soldSerials.length || 1)
  }, [selectedSerialIds, isSerialProduct])

  const toggleSerial = (id: string) => {
    if (soldSerialIds.has(id)) return
    setSelectedSerialIds((prev) =>
      prev.includes(id) ? prev.filter((s) => s !== id) : [...prev, id]
    )
  }

  const handleProductChange = (newProductId: string) => {
    if (lockProductBranch) return
    const product = products.find((p) => p.id === newProductId)
    setProductId(newProductId)
    setCostPrice(product?.purchasePrice ?? 0)
    setMrp(product?.mrp ?? 0) 
    setSelectedSerialIds([])
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    if (!productId) return setError('Please select a product')
    if (!branchId) return setError('Please select a branch')
    if (isSerialProduct && selectedSerialIds.length === 0) return setError('Please select serial numbers')
    if (quantity < soldSerials.length) return setError(`Quantity cannot be less than ${soldSerials.length} (already sold)`)

    try {
      setSaving(true)
      await dealersService.updateStockIn(dealerId, stockIn.id, {
        productId: lockProductBranch ? undefined : productId,
        branchId: lockProductBranch ? undefined : branchId,
        quantity: isSerialProduct ? selectedSerialIds.length : quantity,
        costPrice,
        dealerPurchasePrice,
        mrp,
        lowStockThreshold,
        referenceNo,
        notes,
        ...(isSerialProduct && { serialNumberIds: selectedSerialIds }),
      })
      toast.success('Stock-in record updated successfully.')
      onSuccess()
    } catch (err: any) {
      setError(err?.response?.data?.message ?? 'Failed to update record.')
    } finally {
      setSaving(false)
    }
  }

  const total = quantity * dealerPurchasePrice

  return (
    <Dialog open={open} onOpenChange={(o) => { if (!o) onClose() }}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] flex flex-col p-0 gap-0">
        <DialogHeader className="flex-none px-5 py-4 border-b bg-muted/40 rounded-t-lg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-blue-600 shrink-0">
              <Package className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <DialogTitle className="text-sm font-bold leading-tight">Edit Stock-In Record</DialogTitle>
              <DialogDescription className="text-[11px] mt-0.5">
                {lockProductBranch
                  ? `${soldSerials.length} unit(s) already sold — product/branch locked`
                  : 'Update product, branch, quantity or pricing'}
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {loadingDropdowns ? (
              <div className="flex flex-col items-center justify-center gap-3 py-16 text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin text-blue-500" />
                <span className="text-sm">Loading data…</span>
              </div>
            ) : (
              <>
                {lockProductBranch && (
                  <div className="flex items-start gap-2.5 px-3.5 py-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-700 text-xs">
                    <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{soldSerials.length} serial number(s) have already been sold/billed. You can only add more units to this record — product and branch can't be changed.</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Product</Label>
                  <Select value={productId} onValueChange={handleProductChange} disabled={lockProductBranch}>
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select a product…" />
                    </SelectTrigger>
                    <SelectContent>
                      {products.map((p) => (
                        <SelectItem key={p.id} value={p.id}>
                          <span className="font-medium">{p.name}</span>
                          <span className="text-muted-foreground ml-2 text-xs">{p.sku}</span>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Branch</Label>
                  <Select value={branchId} onValueChange={setBranchId} disabled={lockProductBranch}>
                    <SelectTrigger className="h-10 text-sm">
                      <SelectValue placeholder="Select a branch…" />
                    </SelectTrigger>
                    <SelectContent>
                      {branches.map((b) => (
                        <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  {productId && branchId && (
                    <div className="text-xs text-muted-foreground">
                      {loadingStock ? 'Checking stock…' : branchStock !== null ? `${branchStock} units available in branch` : null}
                    </div>
                  )}
                </div>

                {isSerialProduct && productId && branchId && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label className="text-xs font-semibold flex items-center gap-1.5">
                        <Hash className="w-3 h-3" /> Serial Numbers
                      </Label>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-50 text-blue-600">
                        {selectedSerialIds.length} selected
                      </span>
                    </div>

                    {loadingSerials ? (
                      <div className="flex items-center gap-2 py-3 px-3 bg-muted/50 rounded-lg border">
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground" />
                        <span className="text-xs text-muted-foreground">Loading serial numbers…</span>
                      </div>
                    ) : (
                      <div className="border border-border rounded-lg overflow-hidden">
                        <div className="max-h-44 overflow-y-auto divide-y divide-border">
                          {availableSerials.map((serial) => {
                            const isSelected = selectedSerialIds.includes(serial.id)
                            const isLocked = soldSerialIds.has(serial.id)
                            return (
                              <button
                                key={serial.id}
                                type="button"
                                disabled={isLocked}
                                onClick={() => toggleSerial(serial.id)}
                                className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 text-left transition-colors ${
                                  isLocked ? 'bg-emerald-50 cursor-not-allowed'
                                  : isSelected ? 'bg-blue-50 hover:bg-blue-100' : 'bg-background hover:bg-muted/50'
                                }`}
                              >
                                <span className={`font-mono text-xs font-semibold ${isSelected ? 'text-blue-700' : 'text-foreground'}`}>
                                  {serial.serialNumber}
                                </span>
                                {isLocked && (
                                  <Badge variant="outline" className="text-[9px] px-1.5 py-0 h-4 border-emerald-300 text-emerald-600">
                                    sold — locked
                                  </Badge>
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

                <Separator />

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Quantity</Label>
                    {isSerialProduct ? (
                      <div className="h-10 border rounded-md flex items-center px-3 bg-muted/50 text-sm font-semibold text-muted-foreground">
                        {selectedSerialIds.length}
                      </div>
                    ) : (
                      <Input
                        type="number" min={soldSerials.length || 1}
                        value={quantity}
                        onChange={(e) => setQuantity(Number(e.target.value))}
                      />
                    )}
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Low Stock Threshold</Label>
                    <Input
                      type="number" min={0}
                      value={lowStockThreshold}
                      onChange={(e) => setLowStockThreshold(Number(e.target.value))}
                      placeholder={String(DEFAULT_LOW_STOCK_THRESHOLD)}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Company Purchase Price</Label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                      <Input
                        type="number" min={0} step="0.01"
                        value={costPrice}
                        onChange={(e) => setCostPrice(Number(e.target.value))}
                        className="pl-8"
                      />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label className="text-xs font-semibold">Purchase Price to Dealer</Label>
                    <div className="relative">
                      <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                      <Input
                        type="number" min={0} step="0.01"
                        value={dealerPurchasePrice}
                        onChange={(e) => setDealerPurchasePrice(Number(e.target.value))}
                        className="pl-8"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">MRP</Label>
                  <div className="relative max-w-[200px]">
                    <IndianRupee className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-muted-foreground" />
                    <Input
                      type="number" min={0} step="0.01"
                      value={mrp}
                      onChange={(e) => setMrp(Number(e.target.value))}
                      className="pl-8"
                    />
                  </div>
                </div>

                {quantity > 0 && dealerPurchasePrice > 0 && (
                  <div className="flex items-center justify-between px-4 py-3 bg-blue-50 border border-blue-100 rounded-xl">
                    <span className="text-xs text-blue-500">{quantity} × ₹{dealerPurchasePrice.toLocaleString('en-IN')}</span>
                    <span className="text-base font-bold text-blue-700">₹{total.toLocaleString('en-IN')}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Reference No.</Label>
                  <Input value={referenceNo} onChange={(e) => setReferenceNo(e.target.value)} />
                </div>
                <div className="space-y-1.5">
                  <Label className="text-xs font-semibold">Notes</Label>
                  <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="resize-none" />
                </div>

                {error && (
                  <div className="flex items-start gap-2.5 px-3.5 py-3 bg-destructive/10 border border-destructive/20 rounded-xl text-destructive text-xs">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                    <span>{error}</span>
                  </div>
                )}
              </>
            )}
          </div>

          <DialogFooter className="flex-none px-5 py-4 border-t bg-muted/40 rounded-b-lg">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving || loadingDropdowns} className="gap-2">
              {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {saving ? 'Saving…' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}