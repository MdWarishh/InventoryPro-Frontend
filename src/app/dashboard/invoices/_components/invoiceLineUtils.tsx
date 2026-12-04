'use client'

import { useRef, useState } from 'react'
import { GripVertical, ChevronUp, ChevronDown } from 'lucide-react'

// ── IDs ──────────────────────────────────────────────────────────────────────
export const newUid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`

// ── Dates (local calendar, never via toISOString — that shifts IST dates) ────
export const toYMD = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export const todayYMD = () => toYMD(new Date())

/** Last calendar day of the month of a YYYY-MM-DD date (leap-year safe). */
export function endOfMonthYMD(ymd: string): string {
  const [y, m] = ymd.split('-').map(Number)
  if (!y || !m) return ymd
  return toYMD(new Date(y, m, 0))
}

/** YYYY-MM-DD from an ISO timestamp stored as a date-only value (UTC midnight). */
export const isoToYMD = (iso?: string | null) => (iso ? String(iso).slice(0, 10) : '')

// ── Array reorder ────────────────────────────────────────────────────────────
export function moveIndex<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || to < 0 || from >= arr.length || to >= arr.length) return arr
  const next = [...arr]
  const [x] = next.splice(from, 1)
  next.splice(to, 0, x)
  return next
}

// ── Drag-and-drop for line items (native HTML5 DnD — no extra dependency) ───
// Desktop: drag by the grip handle. Touch devices (no HTML5 DnD): up/down buttons.
export function useRowReorder(onMove: (from: number, to: number) => void) {
  const dragFrom = useRef<number | null>(null)
  const [overIndex, setOverIndex] = useState<number | null>(null)

  const rowProps = (index: number) => ({
    onDragOver: (e: React.DragEvent) => {
      if (dragFrom.current === null) return
      e.preventDefault()
      e.dataTransfer.dropEffect = 'move'
      if (overIndex !== index) setOverIndex(index)
    },
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      const from = dragFrom.current
      dragFrom.current = null
      setOverIndex(null)
      if (from !== null && from !== index) onMove(from, index)
    },
    'data-drag-over': overIndex === index ? 'true' : undefined,
  })

  const handleProps = (index: number) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      dragFrom.current = index
      e.dataTransfer.effectAllowed = 'move'
      e.dataTransfer.setData('text/plain', String(index))
      // Drag the whole row as the preview image.
      const row = (e.currentTarget as HTMLElement).closest('[data-line-row]') as HTMLElement | null
      if (row) e.dataTransfer.setDragImage(row, 20, 20)
    },
    onDragEnd: () => { dragFrom.current = null; setOverIndex(null) },
  })

  return { rowProps, handleProps, overIndex }
}

export function RowReorderControls({
  index, count, onMove, handleProps,
}: {
  index: number
  count: number
  onMove: (from: number, to: number) => void
  handleProps: ReturnType<ReturnType<typeof useRowReorder>['handleProps']>
}) {
  const btn = 'p-0.5 rounded text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className="flex flex-col items-center gap-0.5 pt-5 select-none">
      <button type="button" className={btn} disabled={index === 0} onClick={() => onMove(index, index - 1)} aria-label="Move item up">
        <ChevronUp size={13} />
      </button>
      <span
        {...handleProps}
        title="Drag to reorder"
        aria-label="Drag to reorder"
        className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-indigo-600 p-0.5"
      >
        <GripVertical size={15} />
      </span>
      <button type="button" className={btn} disabled={index === count - 1} onClick={() => onMove(index, index + 1)} aria-label="Move item down">
        <ChevronDown size={13} />
      </button>
    </div>
  )
}
