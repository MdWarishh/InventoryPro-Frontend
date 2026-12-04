'use client'

import { AlertTriangle } from 'lucide-react'
import type { Dealer } from '@/types/dealers.types'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'

interface Props {
  dealer: Dealer | null
  onConfirm: () => Promise<void>
  onClose: () => void
  loading?: boolean
}

export default function DeleteConfirmModal({ dealer, onConfirm, onClose, loading }: Props) {
  return (
    <Dialog open={!!dealer} onOpenChange={(open) => { if (!open) onClose() }}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-destructive/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-4 h-4 text-destructive" />
            </div>
            <div>
              <DialogTitle className="text-base">Delete Dealer</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                Financial records are always preserved
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="text-sm text-muted-foreground space-y-2.5">
          <p>
            Are you sure you want to delete{' '}
            <span className="font-semibold text-foreground">{dealer?.name}</span>?
          </p>
          <div className="rounded-lg border bg-muted/40 px-3 py-2.5 space-y-1.5">
            <p className="text-xs font-semibold text-foreground">What happens:</p>
            <ul className="text-xs space-y-1 list-disc pl-4">
              <li>If the dealer has any stock, sales or invoices, it is <span className="font-medium text-foreground">deactivated</span> instead — all invoices, stock movements and serial history are kept.</li>
              <li>A dealer with no history at all is removed permanently.</li>
              <li>Stock currently with the dealer is not returned automatically — record a sales return first if needed.</li>
            </ul>
          </div>
        </div>

        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            Cancel
          </Button>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={loading}
            className="gap-2"
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                Deleting...
              </>
            ) : (
              'Yes, Delete'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}