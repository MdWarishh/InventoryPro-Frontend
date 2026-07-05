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
              <DialogTitle className="text-base">Delete Dealer Permanently</DialogTitle>
              <DialogDescription className="text-xs mt-0.5">
                This action cannot be undone
              </DialogDescription>
            </div>
          </div>
        </DialogHeader>

        <div className="text-sm text-muted-foreground space-y-2.5">
          <p>
            Are you sure you want to permanently delete{' '}
            <span className="font-semibold text-foreground">{dealer?.name}</span>?
          </p>
          <div className="rounded-lg border bg-muted/40 px-3 py-2.5 space-y-1.5">
            <p className="text-xs font-semibold text-foreground">This will also:</p>
            <ul className="text-xs space-y-1 list-disc pl-4">
              <li>Return all stock given to this dealer back to your inventory</li>
              <li>Remove all sales recorded against this dealer</li>
              <li>Delete all invoices generated for this dealer</li>
            </ul>
          </div>
          <p className="text-xs font-medium text-destructive">
            This data cannot be recovered once deleted.
          </p>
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
              'Yes, Delete Permanently'
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}