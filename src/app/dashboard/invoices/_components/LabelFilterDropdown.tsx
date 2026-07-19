'use client'

import { useState, useEffect, useRef } from 'react'
import { Tag, Plus, X, Check } from 'lucide-react'
import { getAllLabels, createLabel } from '@/services/labels.service'
import type { Label } from '@/types/invoices.types'

interface Props {
  value: string
  onChange: (labelId: string) => void
  branchId?: string
  allowCreate?: boolean   // 👈 ye missing tha — isi ki wajah se red line aa raha tha
}

export default function LabelFilterDropdown({
  value, onChange, branchId, allowCreate = true,   // 👈 destructure yaha karo
}: Props) {
  const [labels, setLabels]     = useState<Label[]>([])
  const [open, setOpen]         = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName]   = useState('')
  const [newColor, setNewColor] = useState('#6366f1')
  const [saving, setSaving]     = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const fetchLabels = async () => {
    try {
      const data = await getAllLabels(branchId)
      setLabels(data)
    } catch (e) { console.error(e) }
  }

  useEffect(() => { fetchLabels() }, [branchId])

  useEffect(() => {
    if (!open) return
    const handler = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false); setCreating(false)
      }
    }
    document.addEventListener('mousedown', handler)
    return () => document.removeEventListener('mousedown', handler)
  }, [open])

  const selectedLabel = labels.find(l => l.id === value)

  const handleCreate = async () => {
    if (!newName.trim()) return
    setSaving(true)
    try {
      const label = await createLabel({ name: newName.trim(), color: newColor, branchId })
      setLabels(prev => [...prev, label].sort((a, b) => a.name.localeCompare(b.name)))
      onChange(label.id)
      setNewName('')
      setCreating(false)
      setOpen(false)
    } catch (e: any) {
      alert(e?.response?.data?.message ?? 'Failed to create label.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        onClick={() => setOpen(v => !v)}
        className="flex items-center gap-2 px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors"
      >
        {selectedLabel ? (
          <>
            <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: selectedLabel.color }} />
            {selectedLabel.name}
          </>
        ) : (
          <>
            <Tag size={14} className="text-gray-400" />
            All Labels
          </>
        )}
      </button>

      {open && (
        <div className="absolute left-0 top-full mt-1 z-50 w-56 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden">
          <button
            onClick={() => { onChange(''); setOpen(false) }}
            className="flex items-center justify-between w-full px-3.5 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            All Labels
            {!value && <Check size={13} className="text-indigo-500" />}
          </button>

          <div className="max-h-52 overflow-y-auto border-t border-gray-100 dark:border-gray-800">
            {labels.map(label => (
              <button
                key={label.id}
                onClick={() => { onChange(label.id); setOpen(false) }}
                className="flex items-center justify-between w-full px-3.5 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
              >
                <span className="flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: label.color }} />
                  {label.name}
                </span>
                {value === label.id && <Check size={13} className="text-indigo-500" />}
              </button>
            ))}
            {labels.length === 0 && (
              <p className="px-3.5 py-2.5 text-xs text-gray-400">No labels yet</p>
            )}
          </div>

          {allowCreate && (
            <div className="border-t border-gray-100 dark:border-gray-800 p-2.5">
              {creating ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <input
                      type="color"
                      value={newColor}
                      onChange={e => setNewColor(e.target.value)}
                      className="w-7 h-7 rounded cursor-pointer border border-gray-200 dark:border-gray-700"
                    />
                    <input
                      autoFocus
                      type="text"
                      placeholder="Label name (e.g. Physio)"
                      value={newName}
                      onChange={e => setNewName(e.target.value)}
                      onKeyDown={e => e.key === 'Enter' && handleCreate()}
                      className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button onClick={() => setCreating(false)} className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors">
                      <X size={14} />
                    </button>
                    <button
                      onClick={handleCreate}
                      disabled={saving || !newName.trim()}
                      className="px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-50"
                    >
                      {saving ? 'Saving...' : 'Create'}
                    </button>
                  </div>
                </div>
              ) : (
                <button
                  onClick={() => setCreating(true)}
                  className="flex items-center gap-1.5 w-full px-1.5 py-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20 rounded-lg transition-colors"
                >
                  <Plus size={13} /> New Label
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  )
}