import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import type { StockOutRecord } from '@/types/stock-transfer.types'
import {
  Table, TableBody, TableCell, TableHead,
  TableHeader, TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel,
  AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Package, Pencil, Trash2, Eye } from 'lucide-react'
import { toast } from 'sonner'
import { stockService } from '@/services/stock-transfer.service'
import StockRecordViewDialog from './StockRecordViewDialog'

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })

interface Props {
  items: StockOutRecord[]
  fetching: boolean
  onEdit: (record: StockOutRecord) => void
  onDeleteSuccess?: () => void
}

export default function StockOutHistoryTable({ items, fetching, onEdit, onDeleteSuccess }: Props) {
  const queryClient = useQueryClient()
  const [deleteTarget, setDeleteTarget] = useState<StockOutRecord | null>(null)
  const [viewTarget, setViewTarget] = useState<StockOutRecord | null>(null)   // ✅ ADD

  const deleteMutation = useMutation({
    mutationFn: (id: string) => stockService.deleteStockOut(id),
    onSuccess: () => {
      toast.success('Stock-out record deleted successfully.')
      queryClient.invalidateQueries({ queryKey: ['stock-history', 'out'] })
      queryClient.invalidateQueries({ queryKey: ['current-stock'] })
      setDeleteTarget(null)
      onDeleteSuccess?.()
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Failed to delete record.')
      setDeleteTarget(null)
    },
  })

  return (
    <>
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent border-border">
            <TableHead className="w-[240px]">Product</TableHead>
            <TableHead>Branch</TableHead>
            <TableHead>Qty</TableHead>
            <TableHead>Selling Price</TableHead>
            <TableHead>Customer</TableHead>
            <TableHead>Dealer</TableHead>
            <TableHead>Invoice</TableHead>
            <TableHead>Date</TableHead>
            <TableHead className="w-[110px]">Actions</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {fetching ? (
            Array.from({ length: 6 }).map((_, i) => (
              <TableRow key={i} className="border-border">
                {[180, 80, 50, 90, 90, 90, 80, 80, 60].map((w, j) => (
                  <TableCell key={j}><Skeleton className="h-4" style={{ width: w }} /></TableCell>
                ))}
              </TableRow>
            ))
          ) : items.length === 0 ? (
            <TableRow>
              <TableCell colSpan={9} className="py-16 text-center">
                <div className="flex flex-col items-center gap-3 text-muted-foreground">
                  <div className="w-12 h-12 rounded-xl bg-muted flex items-center justify-center">
                    <Package className="w-6 h-6" />
                  </div>
                  <div>
                    <p className="font-medium text-foreground">No stock out records</p>
                    <p className="text-sm mt-0.5">Stock out history will appear here.</p>
                  </div>
                </div>
              </TableCell>
            </TableRow>
          ) : items.map(r => {
            // ✅ FIX — backend se dealerName seedha ya invoice.dealer.name se fallback
            const dealerName = r.dealerName || r.dealer?.name || r.invoice?.dealer?.name
            const productLabel = r.product?.name || r.productName || r.displayProductName || '—'

            return (
              <TableRow key={r.id} className="border-border group">
                <TableCell>
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                      <Package className="w-4 h-4 text-primary" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-medium text-foreground text-sm leading-tight">
                        {productLabel}
                      </p>
                      {r.product?.brand ? (
                        <p className="text-[11px] text-muted-foreground mt-0.5">{r.product.brand}</p>
                      ) : r.product?.sku ? (
                        <code className="text-[11px] text-muted-foreground">{r.product.sku}</code>
                      ) : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">{r.branch?.name}</TableCell>
                <TableCell>
                  <Badge className="bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400 font-semibold">
                    -{r.quantity}
                  </Badge>
                </TableCell>
                <TableCell className="text-sm font-semibold text-rose-600 dark:text-rose-400">
                  {fmt(r.sellingPrice)}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {r.customerName || <span className="text-border">—</span>}
                </TableCell>
                <TableCell className="text-sm text-muted-foreground">
                  {dealerName
                    ? <Badge variant="secondary" className="bg-violet-100 text-violet-700 dark:bg-violet-900/30 dark:text-violet-400">{dealerName}</Badge>
                    : <span className="text-border">—</span>}
                </TableCell>
                <TableCell>
                  <code className="text-xs font-mono text-muted-foreground">
                    {r.invoice?.invoiceNumber || '—'}
                  </code>
                </TableCell>
                <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                  {fmtDate(r.date)}
                </TableCell>
                <TableCell>
                  <div className="flex items-center gap-1 opacity-100 transition-opacity">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-white"
                      onClick={() => setViewTarget(r)}
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-white"
                      onClick={() => onEdit(r)}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7 text-muted-foreground hover:text-white"
                      onClick={() => setDeleteTarget(r)}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            )
          })}
        </TableBody>
      </Table>

      <StockRecordViewDialog
        type="out"
        record={viewTarget}
        open={!!viewTarget}
        onOpenChange={(open) => !open && setViewTarget(null)}
      />

      <AlertDialog open={!!deleteTarget} onOpenChange={open => !open && setDeleteTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Stock-Out Record?</AlertDialogTitle>
            <AlertDialogDescription>
              This will reverse the stock count for{' '}
              <span className="font-medium text-foreground">{deleteTarget?.product?.name || deleteTarget?.productName}</span>{' '}
              (qty: {deleteTarget?.quantity}). This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
              disabled={deleteMutation.isPending}
            >
              {deleteMutation.isPending ? 'Deleting…' : 'Delete'}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}