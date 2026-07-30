'use client'

import { useState, useEffect, useRef } from 'react'
import { Tag, Plus, X, Check, Pencil, Trash2 } from 'lucide-react'
import { getAllLabels, createLabel, updateLabel, deleteLabel } from '@/services/labels.service'
import type { Label } from '@/types/invoices.types'

interface Props {
  value: string
  onChange: (labelId: string) => void
  branchId?: string
  allowCreate?: boolean   // 👈 create ke liye
  allowManage?: boolean   // 👈 edit/delete ke liye (default create ke saath hi true)
}

export default function LabelFilterDropdown({
  value, onChange, branchId, allowCreate = true, allowManage,
}: Props) {
  const [labels, setLabels]     = useState<Label[]>([])
  const [open, setOpen]         = useState(false)
  const [creating, setCreating] = useState(false)
  const [newName, setNewName]   = useState('')
  const [newColor, setNewColor] = useState('#6366f1')
  const [saving, setSaving]     = useState(false)

  // 👇 edit state
  const [editingId, setEditingId]     = useState<string | null>(null)
  const [editName, setEditName]       = useState('')
  const [editColor, setEditColor]     = useState('#6366f1')
  const [editSaving, setEditSaving]   = useState(false)
  const [deletingId, setDeletingId]   = useState<string | null>(null)

  const ref = useRef<HTMLDivElement>(null)

  // allowManage defaults to allowCreate agar explicitly pass nahi kiya
  const canManage = allowManage ?? allowCreate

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
        setOpen(false); setCreating(false); setEditingId(null)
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

  const startEdit = (e: React.MouseEvent, label: Label) => {
    e.stopPropagation()
    setEditingId(label.id)
    setEditName(label.name)
    setEditColor(label.color)
  }

  const cancelEdit = () => {
    setEditingId(null)
    setEditName('')
    setEditColor('#6366f1')
  }

  const handleUpdate = async (id: string) => {
    if (!editName.trim()) return
    setEditSaving(true)
    try {
      const updated = await updateLabel(id, { name: editName.trim(), color: editColor })
      setLabels(prev =>
        prev.map(l => (l.id === id ? updated : l)).sort((a, b) => a.name.localeCompare(b.name))
      )
      cancelEdit()
    } catch (e: any) {
      alert(e?.response?.data?.message ?? 'Failed to update label.')
    } finally {
      setEditSaving(false)
    }
  }

  const handleDelete = async (e: React.MouseEvent, id: string, name: string) => {
    e.stopPropagation()
    if (!confirm(`Delete label "${name}"? Invoices using it will just lose the label.`)) return
    setDeletingId(id)
    try {
      await deleteLabel(id)
      setLabels(prev => prev.filter(l => l.id !== id))
      if (value === id) onChange('')
      if (editingId === id) cancelEdit()
    } catch (e: any) {
      alert(e?.response?.data?.message ?? 'Failed to delete label.')
    } finally {
      setDeletingId(null)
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
        <div className="absolute left-0 top-full mt-1 z-50 w-64 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg overflow-hidden">
          <button
            onClick={() => { onChange(''); setOpen(false) }}
            className="flex items-center justify-between w-full px-3.5 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
          >
            All Labels
            {!value && <Check size={13} className="text-indigo-500" />}
          </button>

          <div className="max-h-64 overflow-y-auto border-t border-gray-100 dark:border-gray-800">
            {labels.map(label => (
              <div key={label.id} className="group border-b border-gray-50 dark:border-gray-800/50 last:border-b-0">
                {editingId === label.id ? (
                  <div className="p-2.5 space-y-2 bg-gray-50 dark:bg-gray-800/60">
                    <div className="flex items-center gap-2">
                      <input
                        type="color"
                        value={editColor}
                        onChange={e => setEditColor(e.target.value)}
                        className="w-7 h-7 rounded cursor-pointer border border-gray-200 dark:border-gray-700"
                      />
                      <input
                        autoFocus
                        type="text"
                        value={editName}
                        onChange={e => setEditName(e.target.value)}
                        onKeyDown={e => e.key === 'Enter' && handleUpdate(label.id)}
                        className="flex-1 px-2.5 py-1.5 text-xs border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
                      />
                    </div>
                    <div className="flex justify-end gap-2">
                      <button onClick={cancelEdit} className="p-1.5 text-gray-400 hover:text-gray-600 transition-colors">
                        <X size={14} />
                      </button>
                      <button
                        onClick={() => handleUpdate(label.id)}
                        disabled={editSaving || !editName.trim()}
                        className="px-3 py-1.5 text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg transition-colors disabled:opacity-50"
                      >
                        {editSaving ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center w-full px-3.5 py-2.5 text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                    <button
                      onClick={() => { onChange(label.id); setOpen(false) }}
                      className="flex items-center gap-2 flex-1 min-w-0 text-left"
                    >
                      <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: label.color }} />
                      <span className="truncate">{label.name}</span>
                      {value === label.id && <Check size={13} className="text-indigo-500 shrink-0" />}
                    </button>

                    {canManage && (
                      <div className="flex items-center gap-0.5 shrink-0 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={e => startEdit(e, label)}
                          className="p-1 text-gray-400 hover:text-indigo-500 transition-colors"
                          title="Edit label"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={e => handleDelete(e, label.id, label.name)}
                          disabled={deletingId === label.id}
                          className="p-1 text-gray-400 hover:text-red-500 transition-colors disabled:opacity-50"
                          title="Delete label"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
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