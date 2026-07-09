'use client'

import { useState, useEffect, useCallback } from 'react'
import { Layers, Plus, Pencil, Trash2, Save, X, Clock } from 'lucide-react'
import {
  Sheet, SheetContent, SheetHeader,
  SheetTitle, SheetDescription,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Separator } from '@/components/ui/separator'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import { toast } from 'sonner'
import { attendanceService } from '@/services/attendance.service'
import type { Shift } from '@/types/attendance.types'

interface Props {
  open: boolean
  onClose: () => void
  onChanged?: () => void   // called after create/update/delete, so parent can refresh tables/stats if needed
}

const emptyForm = {
  name: '',
  minimumWorkingHours: '',
  checkInTime: '09:00',
  checkOutTime: '',
  gracePeriodMinutes: '15',
}

export function ShiftManagementSheet({ open, onClose, onChanged }: Props) {
  const [shifts, setShifts] = useState<Shift[]>([])
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)

  const [editingId, setEditingId] = useState<string | null>(null) // null = not editing, 'new' = create form
  const [form, setForm] = useState(emptyForm)

  const fetchShifts = useCallback(async () => {
    setLoading(true)
    try {
      const res = await attendanceService.getShifts()
      setShifts(res)
    } catch {
      toast.error('Failed to load shifts')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { if (open) fetchShifts() }, [open, fetchShifts])

  const startCreate = () => {
    setForm(emptyForm)
    setEditingId('new')
  }

  const startEdit = (shift: Shift) => {
    setForm({
      name: shift.name,
      minimumWorkingHours: String(shift.minimumWorkingHours),
      checkInTime: shift.checkInTime,
      checkOutTime: shift.checkOutTime ?? '',
      gracePeriodMinutes: String(shift.gracePeriodMinutes),
    })
    setEditingId(shift.id)
  }

  const cancelForm = () => {
    setEditingId(null)
    setForm(emptyForm)
  }

  const handleSave = async () => {
    if (!form.name.trim() || !form.minimumWorkingHours || !form.checkInTime) {
      toast.error('Name, minimum hours aur check-in time required hain')
      return
    }

    setSaving(true)
    try {
      const payload = {
        name: form.name.trim(),
        minimumWorkingHours: Number(form.minimumWorkingHours),
        checkInTime: form.checkInTime,
        checkOutTime: form.checkOutTime || null,
        gracePeriodMinutes: form.gracePeriodMinutes ? Number(form.gracePeriodMinutes) : 15,
      }

      if (editingId === 'new') {
        await attendanceService.createShift(payload)
        toast.success('Shift created successfully!')
      } else if (editingId) {
        await attendanceService.updateShift(editingId, payload)
        toast.success('Shift updated successfully!')
      }

      cancelForm()
      fetchShifts()
      onChanged?.()
    } catch (e: any) {
      toast.error(e?.response?.data?.message || 'Failed to save shift')
    } finally {
      setSaving(false)
    }
  }

  const handleDeactivate = async (shift: Shift) => {
    if (!confirm(`Deactivate "${shift.name}"? Staff assigned to it will fall back to branch default.`)) return
    try {
      await attendanceService.deleteShift(shift.id)
      toast.success('Shift deactivated')
      fetchShifts()
      onChanged?.()
    } catch {
      toast.error('Failed to deactivate shift')
    }
  }

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-lg flex flex-col p-0">
        <SheetHeader className="px-6 pt-6 pb-4 border-b shrink-0">
          <SheetTitle className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-primary" />
            Manage Shifts
          </SheetTitle>
          <SheetDescription>
            Create different working-hour profiles — e.g. 6hr part-time, 9hr full-time —
            and assign each staff member to one from their calendar view.
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-4">

          {/* Create button */}
          {editingId === null && (
            <Button variant="outline" className="w-full" onClick={startCreate}>
              <Plus className="h-4 w-4 mr-2" />
              Create New Shift
            </Button>
          )}

          {/* Create/Edit form */}
          {editingId !== null && (
            <div className="rounded-xl border p-4 space-y-4 bg-muted/20">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium">
                  {editingId === 'new' ? 'New Shift' : 'Edit Shift'}
                </p>
                <Button variant="ghost" size="icon" className="h-7 w-7" onClick={cancelForm}>
                  <X className="h-4 w-4" />
                </Button>
              </div>

              <div className="space-y-2">
                <Label className="text-xs text-muted-foreground">Shift Name</Label>
                <Input
                  placeholder="e.g. Part Time - 6hr"
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="h-9"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Minimum Hours/Day</Label>
                  <Input
                    type="number"
                    min={1}
                    max={24}
                    step={0.5}
                    placeholder="6"
                    value={form.minimumWorkingHours}
                    onChange={(e) => setForm((f) => ({ ...f, minimumWorkingHours: e.target.value }))}
                    className="h-9"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Grace Period (mins)</Label>
                  <Input
                    type="number"
                    min={0}
                    max={120}
                    placeholder="15"
                    value={form.gracePeriodMinutes}
                    onChange={(e) => setForm((f) => ({ ...f, gracePeriodMinutes: e.target.value }))}
                    className="h-9"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Expected Check-in</Label>
                  <Input
                    type="time"
                    value={form.checkInTime}
                    onChange={(e) => setForm((f) => ({ ...f, checkInTime: e.target.value }))}
                    className="h-9"
                  />
                </div>
                <div className="space-y-2">
                  <Label className="text-xs text-muted-foreground">Expected Check-out</Label>
                  <Input
                    type="time"
                    value={form.checkOutTime}
                    onChange={(e) => setForm((f) => ({ ...f, checkOutTime: e.target.value }))}
                    className="h-9"
                  />
                </div>
              </div>

              <p className="text-xs text-muted-foreground leading-relaxed">
                Check-in after (expected time + grace period) will be marked <strong>Late</strong>.
                Status (Present/Half Day) is calculated against the minimum hours above.
              </p>

              <Button className="w-full" onClick={handleSave} disabled={saving}>
                <Save className="h-4 w-4 mr-2" />
                {saving ? 'Saving...' : 'Save Shift'}
              </Button>
            </div>
          )}

          <Separator />

          {/* Shift list */}
          {loading ? (
            <div className="space-y-2">
              {Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-16 w-full rounded-lg" />
              ))}
            </div>
          ) : shifts.length === 0 ? (
            <p className="text-center text-sm text-muted-foreground py-8">
              No shifts created yet. Create one to assign different working hours to your staff.
            </p>
          ) : (
            <div className="space-y-2">
              {shifts.map((s) => (
                <div
                  key={s.id}
                  className={`rounded-lg border px-3 py-2.5 flex items-center justify-between gap-3 ${
                    !s.isActive ? 'opacity-50' : ''
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium truncate">{s.name}</p>
                    <p className="text-xs text-muted-foreground flex items-center gap-1 mt-0.5">
                      <Clock className="h-3 w-3" />
                      {s.minimumWorkingHours}h/day · in by {s.checkInTime}
                      {!s.isActive && (
                        <Badge variant="outline" className="ml-1 text-[10px] px-1.5 py-0">Inactive</Badge>
                      )}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-8 w-8"
                      onClick={() => startEdit(s)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    {s.isActive && (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-destructive hover:text-destructive"
                        onClick={() => handleDeactivate(s)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}