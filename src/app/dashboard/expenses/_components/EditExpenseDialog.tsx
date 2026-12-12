'use client'

import { localYMD } from '@/lib/utils'
import { useEffect, useState } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useUpdateExpense } from '@/hooks/useExpenses'
import type { Expense, CreateExpensePayload, PaymentMethod } from '@/types/expenses.types'

// ─── Constants ────────────────────────────────────────────────────────────────

const PAYMENT_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'BANK', label: 'Bank Transfer' },
  { value: 'CARD', label: 'Card' },
  { value: 'OTHER', label: 'Other' },
]

const today = () => localYMD()

function toFormState(expense: Expense): CreateExpensePayload {
  return {
    title: expense.title || '',
    amount: expense.amount,
    category: expense.category || '',
    paymentMethod: expense.paymentMethod,
    notes: expense.notes || '',
    date: expense.date.split('T')[0],
  }
}

// ─── Component ────────────────────────────────────────────────────────────────

interface Props {
  expense: Expense | null           // null = dialog closed
  onOpenChange: (open: boolean) => void
  onSuccess: () => void
}

export function EditExpenseDialog({ expense, onOpenChange, onSuccess }: Props) {
  const [form, setForm] = useState<CreateExpensePayload>({
    title: '', amount: 0, category: '', paymentMethod: 'CASH', notes: '', date: today(),
  })
  const [amountErr, setAmountErr] = useState('')

  const { update, isSubmitting } = useUpdateExpense(() => {
    setAmountErr('')
    onSuccess()
    onOpenChange(false)
  })

  // Reset the form whenever a different expense is opened for editing
  useEffect(() => {
    if (expense) {
      setForm(toFormState(expense))
      setAmountErr('')
    }
  }, [expense])

  const set = (key: keyof CreateExpensePayload, value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  const handleSubmit = async () => {
    if (!expense) return
    if (!form.amount || Number(form.amount) <= 0) {
      setAmountErr('Amount is required')
      return
    }
    setAmountErr('')
    await update(expense.id, {
      ...form,
      amount: Number(form.amount),
      title: form.title || undefined,
      category: form.category || undefined,
      notes: form.notes || undefined,
    })
  }

  return (
    <Dialog open={!!expense} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base font-semibold">
            <div className="w-6 h-6 rounded-md bg-violet-100 dark:bg-violet-900/40 flex items-center justify-center">
              <Pencil className="w-3.5 h-3.5 text-violet-600" />
            </div>
            Edit Expense
          </DialogTitle>
        </DialogHeader>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 py-2">
          {/* Amount — required */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-zinc-500">
              Amount <span className="text-red-500">*</span>
            </Label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400 text-sm font-medium">₹</span>
              <Input
                type="number"
                min="0"
                step="0.01"
                value={form.amount || ''}
                onChange={(e) => set('amount', e.target.value)}
                className={`pl-7 ${amountErr ? 'border-red-400 focus-visible:ring-red-400' : ''}`}
              />
            </div>
            {amountErr && <p className="text-xs text-red-500">{amountErr}</p>}
          </div>

          {/* Title */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-zinc-500">Title</Label>
            <Input
              placeholder="e.g. Office supplies"
              value={form.title}
              onChange={(e) => set('title', e.target.value)}
            />
          </div>

          {/* Category */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-zinc-500">Category</Label>
            <Input
              placeholder="e.g. Travel"
              value={form.category}
              onChange={(e) => set('category', e.target.value)}
            />
          </div>

          {/* Payment Method */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-zinc-500">Payment Method</Label>
            <Select value={form.paymentMethod} onValueChange={(v) => set('paymentMethod', v)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m.value} value={m.value}>
                    {m.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date */}
          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-zinc-500">Date</Label>
            <Input
              type="date"
              value={form.date}
              max={today()}
              onChange={(e) => set('date', e.target.value)}
            />
          </div>

          {/* Notes */}
          <div className="space-y-1.5 sm:col-span-2">
            <Label className="text-xs font-medium text-zinc-500">Notes</Label>
            <Input
              placeholder="Optional note..."
              value={form.notes}
              onChange={(e) => set('notes', e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="bg-violet-600 hover:bg-violet-700 text-white gap-2"
          >
            {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
            Save Changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}