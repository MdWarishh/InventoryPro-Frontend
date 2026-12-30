'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
import { toast } from 'sonner'
import { Loader2, Plus, X, Search, Hash, PackagePlus, UserPlus, ListChecks } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useAuth } from '@/hooks/useAuth'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import { branchesService } from '@/services/branches.service'
import settingsService from '@/services/settings.service'
import { GST_STATES, stateCodeFromGSTIN, stateCodeFromName } from '@/lib/gstStates'
import { deliveryChallanService as svc, apiError } from '@/services/deliveryChallan.service'
import type {
  ChallanItem, ChallanParty, ChallanPayload, ChallanProduct, ChallanSerial, ChallanStatus, DeliveryChallan,
} from '@/types/deliveryChallan.types'
import {
  inputCls, labelCls, CHALLAN_TYPES, STATUS_META, STATUSES, inr, amountInWords, todayIST, toInputDate,
} from './challanConfig'

const COURIERS = ['Nawaz International Courier', 'DTDC', 'Blue Dart', 'Shree Maruti Courier', 'India Post', 'Delhivery', 'By hand (staff)']

type Row = ChallanItem & { key: string; hasSerialNumbers?: boolean }
let rowSeq = 0
const newRow = (p: Partial<Row> = {}): Row => ({
  key: `r${++rowSeq}`, productId: null, productName: '', serialNumbers: '', hsnCode: '', quantity: 1, unitPrice: 0, discount: 0, ...p,
})
const lineAmount = (r: Row) => Math.max(0, Math.round(((Number(r.quantity) || 0) * (Number(r.unitPrice) || 0) - (Number(r.discount) || 0)) * 100) / 100)

interface FormState {
  challanNumber: string
  date: string
  type: string
  status: ChallanStatus
  branchId: string
  placeOfSupplyCode: string
  transporter: string
  trackingNumber: string
  expectedReturnDate: string
  dealerId: string | null
  consigneeName: string
  consigneeAddress: string
  consigneeMobile: string
  consigneeState: string
  consigneeGstin: string
  sameAsConsignee: boolean
  shipName: string
  shipAddress: string
  shipMobile: string
  shipState: string
  shipGstin: string
  remarks: string
  signatory: string
}

const fromChallan = (c: DeliveryChallan): FormState => ({
  challanNumber: c.challanNumber,
  date: toInputDate(c.date),
  type: c.type,
  status: c.status,
  branchId: c.branchId,
  placeOfSupplyCode: c.placeOfSupplyCode ?? '',
  transporter: c.transporter ?? '',
  trackingNumber: c.trackingNumber ?? '',
  expectedReturnDate: toInputDate(c.expectedReturnDate),
  dealerId: c.dealerId ?? null,
  consigneeName: c.consigneeName,
  consigneeAddress: c.consigneeAddress ?? '',
  consigneeMobile: c.consigneeMobile ?? '',
  consigneeState: c.consigneeState ?? '',
  consigneeGstin: c.consigneeGstin ?? '',
  sameAsConsignee: c.sameAsConsignee,
  shipName: c.shipName ?? '',
  shipAddress: c.shipAddress ?? '',
  shipMobile: c.shipMobile ?? '',
  shipState: c.shipState ?? '',
  shipGstin: c.shipGstin ?? '',
  remarks: c.remarks ?? '',
  signatory: c.signatory ?? '',
})

function Card({ title, right, children, className }: { title: string; right?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5', className)}>
      <div className="flex items-center justify-between gap-3 mb-4">
        <h2 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  )
}

// ── Party picker: type a name, pick a saved party or keep it as a new one ────
function PartyInput({ value, parties, onChange, onPick, inputRef }: {
  value: string; parties: ChallanParty[]; onChange: (v: string) => void; onPick: (p: ChallanParty) => void
  inputRef: React.RefObject<HTMLInputElement>
}) {
  const [open, setOpen] = useState(false)
  const q = value.trim().toLowerCase()
  const list = (q ? parties.filter(p => p.name.toLowerCase().includes(q)) : parties).slice(0, 40)
  const srcLabel = { PAST: 'Earlier challan', DEALER: 'Dealer', BRANCH: 'Our branch' } as const
  return (
    <div className="relative">
      <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input ref={inputRef} className={cn(inputCls, 'pl-9')} value={value} placeholder="Search saved party or type a new name"
        onChange={e => { onChange(e.target.value); setOpen(true) }}
        onFocus={() => setOpen(true)} onBlur={() => setTimeout(() => setOpen(false), 150)} />
      {open && list.length > 0 && (
        <div className="absolute z-30 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-lg p-1">
          {list.map((p, i) => (
            <button type="button" key={p.name + i} onMouseDown={e => e.preventDefault()} onClick={() => { onPick(p); setOpen(false) }}
              className="w-full text-left px-3 py-2 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/30">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-medium text-zinc-900 dark:text-zinc-100 truncate">{p.name}</span>
                <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-400 shrink-0">{srcLabel[p.source]}</span>
              </div>
              {(p.address || p.state) && <div className="text-xs text-zinc-500 truncate">{[p.address, p.state].filter(Boolean).join(' · ')}</div>}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Product picker (inventory) ───────────────────────────────────────────────
function ProductPicker({ branchId, onPick, onClose }: { branchId?: string; onPick: (p: ChallanProduct) => void; onClose: () => void }) {
  const [q, setQ] = useState('')
  const [list, setList] = useState<ChallanProduct[]>([])
  const [loading, setLoading] = useState(true)
  useEffect(() => {
    let live = true
    setLoading(true)
    const t = setTimeout(() => {
      svc.products(q, branchId).then(r => { if (live) setList(r) }).catch(() => { if (live) setList([]) }).finally(() => { if (live) setLoading(false) })
    }, 250)
    return () => { live = false; clearTimeout(t) }
  }, [q, branchId])
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-lg shadow-2xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Add item from inventory</h3>
          <button onClick={onClose} className="text-zinc-400 hover:text-zinc-600" aria-label="Close"><X size={18} /></button>
        </div>
        <div className="px-5 py-3 border-b border-zinc-100 dark:border-zinc-800">
          <div className="relative">
            <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input autoFocus className={cn(inputCls, 'pl-9')} value={q} onChange={e => setQ(e.target.value)} placeholder="Search product name, SKU or brand…" />
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-2">
          {loading ? (
            <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-zinc-400" /></div>
          ) : list.length === 0 ? (
            <p className="text-center text-xs text-zinc-400 py-10">No matching product.</p>
          ) : list.map(p => (
            <button key={p.id} onClick={() => { onPick(p); onClose() }}
              className="w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg hover:bg-violet-50 dark:hover:bg-violet-950/30 text-left">
              <div className="min-w-0">
                <p className="text-sm font-medium text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                  <span className="truncate">{p.name}</span>
                  {p.hasSerialNumbers && <span className="inline-flex items-center gap-0.5 text-[10px] bg-amber-100 dark:bg-amber-900/40 text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-full font-semibold"><Hash size={9} />Serial</span>}
                </p>
                <p className="text-xs text-zinc-400 mt-0.5">{p.sku}{p.hsnCode ? ` · HSN ${p.hsnCode}` : ''} · MRP {inr(p.mrp)} · {p.stock} in stock</p>
              </div>
              <Plus size={15} className="text-violet-500 shrink-0" />
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

// ── Serial picker for one row ────────────────────────────────────────────────
function SerialPicker({ productId, productName, branchId, current, onDone, onClose }: {
  productId: string; productName: string; branchId?: string; current: string; onDone: (serials: string[]) => void; onClose: () => void
}) {
  const [list, setList] = useState<ChallanSerial[] | null>(null)
  const [q, setQ] = useState('')
  const [picked, setPicked] = useState<Set<string>>(() => new Set(current.split('/').map(s => s.trim()).filter(Boolean)))
  useEffect(() => { svc.serials(productId, branchId).then(setList).catch(() => setList([])) }, [productId, branchId])
  const shown = (list ?? []).filter(s => !q || s.serialNumber.toLowerCase().includes(q.toLowerCase()))
  const toggle = (sn: string) => setPicked(prev => { const n = new Set(prev); if (n.has(sn)) n.delete(sn); else n.add(sn); return n })
  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/50 p-4" onClick={onClose}>
      <div className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-md shadow-2xl max-h-[80vh] flex flex-col" onClick={e => e.stopPropagation()}>
        <div className="px-5 py-4 border-b border-zinc-100 dark:border-zinc-800">
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-50">Serial numbers</h3>
          <p className="text-xs text-zinc-500 mt-0.5 truncate">{productName}</p>
        </div>
        <div className="px-5 py-3 border-b border-zinc-100 dark:border-zinc-800">
          <input autoFocus className={inputCls} value={q} onChange={e => setQ(e.target.value)} placeholder="Search serial…" />
        </div>
        <div className="overflow-y-auto flex-1 p-2">
          {list === null ? (
            <div className="py-10 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-zinc-400" /></div>
          ) : shown.length === 0 ? (
            <p className="text-center text-xs text-zinc-400 py-10">No serial numbers found. You can type them in the row instead.</p>
          ) : shown.map(s => (
            <label key={s.id} className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer">
              <input type="checkbox" className="accent-violet-600 w-4 h-4" checked={picked.has(s.serialNumber)} onChange={() => toggle(s.serialNumber)} />
              <span className="text-sm font-mono text-zinc-900 dark:text-zinc-100 flex-1">{s.serialNumber}</span>
              <span className={cn('text-[10px] font-semibold px-1.5 py-0.5 rounded-full',
                s.status === 'AVAILABLE' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300' : 'bg-zinc-100 text-zinc-500 dark:bg-zinc-800')}>
                {s.status === 'AVAILABLE' ? 'In stock' : s.status.charAt(0) + s.status.slice(1).toLowerCase()}
              </span>
            </label>
          ))}
        </div>
        <div className="px-5 py-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-500">{picked.size} selected</span>
          <div className="flex gap-2">
            <button onClick={onClose} className="h-9 px-3 rounded-lg text-sm border border-zinc-200 dark:border-zinc-700">Cancel</button>
            <button onClick={() => { onDone([...picked]); onClose() }} className="h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white">Use selected</button>
          </div>
        </div>
      </div>
    </div>
  )
}

// ═════════════════════════════════════════════════════════════════════════════
export default function ChallanForm({ challan }: { challan?: DeliveryChallan }) {
  const router = useRouter()
  const { user, isSuperAdmin } = useAuth()
  const { branchId: selectedBranchId } = useBranchFilter()
  const editing = !!challan

  const [f, setF] = useState<FormState>(() => challan ? fromChallan(challan) : {
    challanNumber: '', date: todayIST(), type: CHALLAN_TYPES[0], status: 'DRAFT',
    branchId: (isSuperAdmin ? selectedBranchId : user?.branchId) ?? '',
    placeOfSupplyCode: '', transporter: '', trackingNumber: '', expectedReturnDate: '', dealerId: null,
    consigneeName: '', consigneeAddress: '', consigneeMobile: '', consigneeState: '', consigneeGstin: '',
    sameAsConsignee: true, shipName: '', shipAddress: '', shipMobile: '', shipState: '', shipGstin: '',
    remarks: '', signatory: '',
  })
  const [rows, setRows] = useState<Row[]>(() => challan ? challan.items.map(it => newRow({ ...it })) : [])
  const [branches, setBranches] = useState<{ id: string; name: string }[]>([])
  const [parties, setParties] = useState<ChallanParty[]>([])
  const [pickerOpen, setPickerOpen] = useState(false)
  const [serialRow, setSerialRow] = useState<Row | null>(null)
  const [saving, setSaving] = useState<'draft' | 'pdf' | null>(null)
  const partyRef = useRef<HTMLInputElement>(null)
  const set = <K extends keyof FormState>(k: K, v: FormState[K]) => setF(prev => ({ ...prev, [k]: v }))

  // Next number (new challan only) — editable, so old series can be continued.
  useEffect(() => {
    if (editing) return
    svc.nextNumber().then(n => setF(prev => (prev.challanNumber ? prev : { ...prev, challanNumber: n }))).catch(() => {})
  }, [editing])

  useEffect(() => {
    if (!isSuperAdmin) return
    branchesService.getAll().then(list => {
      setBranches(list.map(b => ({ id: b.id, name: b.name })))
      setF(prev => (prev.branchId || !list.length ? prev : { ...prev, branchId: list[0].id }))
    }).catch(() => {})
  }, [isSuperAdmin])

  useEffect(() => { svc.parties(f.branchId || undefined).then(setParties).catch(() => setParties([])) }, [f.branchId])

  // Default "Authorised Signatory" name = the branch's company name.
  useEffect(() => {
    if (editing || !f.branchId) return
    settingsService.getSettings(f.branchId).then(s => {
      const name = s?.legalName || s?.companyName
      if (name) setF(prev => (prev.signatory ? prev : { ...prev, signatory: name }))
    }).catch(() => {})
  }, [editing, f.branchId])

  const branchName = isSuperAdmin ? branches.find(b => b.id === f.branchId)?.name : user?.branch?.name

  const pickParty = (p: ChallanParty) => {
    const code = stateCodeFromGSTIN(p.gstin) || stateCodeFromName(p.state)
    setF(prev => ({
      ...prev,
      dealerId: p.dealerId ?? null,
      consigneeName: p.name,
      consigneeAddress: p.address ?? '',
      consigneeMobile: p.mobile ?? '',
      consigneeState: p.state ?? (code ? GST_STATES.find(s => s.code === code)?.name ?? '' : ''),
      consigneeGstin: p.gstin ?? '',
      placeOfSupplyCode: prev.placeOfSupplyCode || code,
      type: p.source === 'BRANCH' && !editing ? 'Stock Transfer' : prev.type,
    }))
  }
  const newParty = () => {
    setF(prev => ({ ...prev, dealerId: null, consigneeName: '', consigneeAddress: '', consigneeMobile: '', consigneeState: '', consigneeGstin: '' }))
    setTimeout(() => partyRef.current?.focus(), 0)
  }
  const onStateChange = (v: string) => {
    setF(prev => ({ ...prev, consigneeState: v, placeOfSupplyCode: prev.placeOfSupplyCode || stateCodeFromName(v) }))
  }

  const updateRow = (key: string, patch: Partial<Row>) => setRows(prev => prev.map(r => (r.key === key ? { ...r, ...patch } : r)))
  const removeRow = (key: string) => setRows(prev => prev.filter(r => r.key !== key))
  const addProduct = (p: ChallanProduct) => setRows(prev => [...prev, newRow({
    productId: p.id, productName: p.name, hsnCode: p.hsnCode ?? '', unitPrice: p.mrp || p.sellingPrice || 0, hasSerialNumbers: p.hasSerialNumbers,
  })])

  const totals = useMemo(() => {
    const valid = rows.filter(r => r.productName.trim())
    return {
      items: valid.length,
      qty: valid.reduce((s, r) => s + (Number(r.quantity) || 0), 0),
      discount: valid.reduce((s, r) => s + (Number(r.discount) || 0), 0),
      value: valid.reduce((s, r) => s + lineAmount(r), 0),
    }
  }, [rows])

  const ship = f.sameAsConsignee
    ? { name: f.consigneeName, address: f.consigneeAddress, mobile: f.consigneeMobile, state: f.consigneeState, gstin: f.consigneeGstin }
    : { name: f.shipName, address: f.shipAddress, mobile: f.shipMobile, state: f.shipState, gstin: f.shipGstin }

  const save = async (mode: 'draft' | 'pdf') => {
    if (!f.consigneeName.trim()) { toast.error('Please enter the consignee (party) name'); partyRef.current?.focus(); return }
    const items = rows.filter(r => r.productName.trim())
    if (!items.length) { toast.error('Please add at least one item'); return }
    const badQty = items.find(r => !(Number(r.quantity) >= 1))
    if (badQty) { toast.error(`Quantity for "${badQty.productName}" must be 1 or more`); return }
    const badDisc = items.find(r => (Number(r.discount) || 0) > (Number(r.quantity) || 0) * (Number(r.unitPrice) || 0))
    if (badDisc) { toast.error(`Discount for "${badDisc.productName}" is more than its amount`); return }
    if (isSuperAdmin && !f.branchId) { toast.error('Please choose the branch'); return }

    // New: "Save as Draft" saves a draft. Edit: "Save changes" keeps the chosen status.
    const status: ChallanStatus = mode === 'draft'
      ? (editing ? f.status : 'DRAFT')
      : (f.status === 'DRAFT' ? 'IN_TRANSIT' : f.status)
    const payload: ChallanPayload = {
      ...f,
      status,
      branchId: f.branchId || undefined,
      items: items.map(r => ({
        productId: r.productId || null,
        productName: r.productName.trim(),
        serialNumbers: (r.serialNumbers ?? '').trim(),
        hsnCode: (r.hsnCode ?? '').trim(),
        quantity: Math.trunc(Number(r.quantity) || 0),
        unitPrice: Number(r.unitPrice) || 0,
        discount: Number(r.discount) || 0,
      })),
    }
    setSaving(mode)
    try {
      const saved = editing ? await svc.update(challan!.id, payload) : await svc.create(payload)
      toast.success(mode === 'draft' && !editing ? `Saved as draft (${saved.challanNumber})` : `Challan ${saved.challanNumber} saved`)
      router.push(`/dashboard/delivery-challans/${saved.id}${mode === 'pdf' ? '?print=1' : ''}`)
    } catch (e) {
      toast.error(apiError(e, 'Could not save the challan'))
      setSaving(null)
    }
  }

  const numCls = cn(inputCls, 'text-right px-2')

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 py-6 space-y-5">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div>
            <p className="text-xs text-zinc-500">
              <Link href="/dashboard/delivery-challans" className="text-violet-600 hover:underline">Delivery Challans</Link> / {editing ? challan!.challanNumber : 'New'}
            </p>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50 mt-0.5">{editing ? 'Edit Delivery Challan' : 'New Delivery Challan'}</h1>
          </div>
          <div className="sm:ml-auto flex flex-wrap gap-2">
            <button onClick={() => router.back()} disabled={!!saving} className="h-9 px-4 rounded-lg text-sm font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800">Cancel</button>
            <button onClick={() => save('draft')} disabled={!!saving} className="h-9 px-4 rounded-lg text-sm font-semibold border border-violet-300 dark:border-violet-800 text-violet-700 dark:text-violet-300 bg-white dark:bg-zinc-900 hover:bg-violet-50 dark:hover:bg-violet-950/30 inline-flex items-center gap-1.5 disabled:opacity-60">
              {saving === 'draft' && <Loader2 className="w-4 h-4 animate-spin" />} {editing ? 'Save changes' : 'Save as Draft'}
            </button>
            <button onClick={() => save('pdf')} disabled={!!saving} className="h-9 px-4 rounded-lg text-sm font-semibold bg-violet-600 hover:bg-violet-700 text-white inline-flex items-center gap-1.5 disabled:opacity-60">
              {saving === 'pdf' && <Loader2 className="w-4 h-4 animate-spin" />} Save &amp; Generate PDF
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-5 items-start">
          <div className="space-y-5 min-w-0">
            {/* A */}
            <Card title="A · Challan Details">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div>
                  <label className={labelCls}>Challan No. (auto)</label>
                  <input className={cn(inputCls, 'bg-zinc-50 dark:bg-zinc-800/60 font-medium')} value={f.challanNumber}
                    onChange={e => set('challanNumber', e.target.value.toUpperCase())} placeholder="DC-00001" />
                </div>
                <div>
                  <label className={labelCls}>Date of Challan</label>
                  <input type="date" className={inputCls} value={f.date} onChange={e => set('date', e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Challan Type</label>
                  <select className={inputCls} value={f.type} onChange={e => set('type', e.target.value)}>
                    {[...new Set([...CHALLAN_TYPES, f.type])].map(t => <option key={t}>{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>From Branch</label>
                  {isSuperAdmin ? (
                    <select className={inputCls} value={f.branchId} onChange={e => set('branchId', e.target.value)}>
                      {!f.branchId && <option value="">Choose branch</option>}
                      {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  ) : (
                    <input className={inputCls} value={branchName ?? (editing ? challan?.branch?.name ?? '' : '')} disabled />
                  )}
                </div>
                <div>
                  <label className={labelCls}>Place of Supply</label>
                  <select className={inputCls} value={f.placeOfSupplyCode} onChange={e => set('placeOfSupplyCode', e.target.value)}>
                    <option value="">— Not shown —</option>
                    {GST_STATES.map(s => <option key={s.code} value={s.code}>{s.name} ({s.code})</option>)}
                  </select>
                </div>
                <div>
                  <label className={labelCls}>Transporter / Courier</label>
                  <input className={inputCls} list="dc-couriers" value={f.transporter} onChange={e => set('transporter', e.target.value)} placeholder="e.g. Nawaz International Courier" />
                  <datalist id="dc-couriers">{COURIERS.map(c => <option key={c} value={c} />)}</datalist>
                </div>
                <div>
                  <label className={labelCls}>Tracking / Docket No.</label>
                  <input className={inputCls} value={f.trackingNumber} onChange={e => set('trackingNumber', e.target.value)} placeholder="e.g. NIC88427" />
                </div>
                <div>
                  <label className={labelCls}>Expected Return Date (Optional)</label>
                  <input type="date" className={inputCls} value={f.expectedReturnDate} min={f.date || undefined} onChange={e => set('expectedReturnDate', e.target.value)} />
                </div>
              </div>
            </Card>

            {/* B + C */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <Card title="B · Consignee (Bill To)" right={
                <button type="button" onClick={newParty} className="text-xs font-semibold text-violet-600 hover:text-violet-700 inline-flex items-center gap-1">
                  <UserPlus className="w-3.5 h-3.5" /> Add new party
                </button>
              }>
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Party (saved list or new name)</label>
                    <PartyInput inputRef={partyRef} value={f.consigneeName} parties={parties}
                      onChange={v => setF(prev => ({ ...prev, consigneeName: v, dealerId: null }))} onPick={pickParty} />
                  </div>
                  <div>
                    <label className={labelCls}>Address</label>
                    <textarea rows={2} className={cn(inputCls, 'h-auto py-2 resize-none')} value={f.consigneeAddress} onChange={e => set('consigneeAddress', e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.2fr_1fr] gap-3">
                    <div>
                      <label className={labelCls}>Mobile</label>
                      <input className={inputCls} inputMode="tel" value={f.consigneeMobile} onChange={e => set('consigneeMobile', e.target.value)} />
                    </div>
                    <div>
                      <label className={labelCls}>State</label>
                      <input className={inputCls} list="dc-states" value={f.consigneeState} onChange={e => onStateChange(e.target.value)} />
                    </div>
                    <div>
                      <label className={labelCls}>GSTIN / UIN</label>
                      <input className={cn(inputCls, 'uppercase')} value={f.consigneeGstin} onChange={e => set('consigneeGstin', e.target.value.toUpperCase())} />
                    </div>
                  </div>
                </div>
              </Card>

              <Card title="C · Shipped To" right={
                <label className="text-sm text-zinc-700 dark:text-zinc-300 inline-flex items-center gap-2 cursor-pointer">
                  <input type="checkbox" className="accent-violet-600 w-4 h-4" checked={f.sameAsConsignee}
                    onChange={e => setF(prev => ({
                      ...prev, sameAsConsignee: e.target.checked,
                      ...(!e.target.checked && !prev.shipName && {
                        shipName: prev.consigneeName, shipAddress: prev.consigneeAddress, shipMobile: prev.consigneeMobile,
                        shipState: prev.consigneeState, shipGstin: prev.consigneeGstin,
                      }),
                    }))} />
                  Same as Consignee
                </label>
              }>
                <div className="space-y-3">
                  <div>
                    <label className={labelCls}>Name</label>
                    <input className={inputCls} disabled={f.sameAsConsignee} value={ship.name} onChange={e => set('shipName', e.target.value)} />
                  </div>
                  <div>
                    <label className={labelCls}>Address</label>
                    <textarea rows={2} className={cn(inputCls, 'h-auto py-2 resize-none')} disabled={f.sameAsConsignee} value={ship.address} onChange={e => set('shipAddress', e.target.value)} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-[1fr_1.2fr_1fr] gap-3">
                    <div>
                      <label className={labelCls}>Mobile</label>
                      <input className={inputCls} disabled={f.sameAsConsignee} value={ship.mobile} onChange={e => set('shipMobile', e.target.value)} />
                    </div>
                    <div>
                      <label className={labelCls}>State</label>
                      <input className={inputCls} list="dc-states" disabled={f.sameAsConsignee} value={ship.state} onChange={e => set('shipState', e.target.value)} />
                    </div>
                    <div>
                      <label className={labelCls}>GSTIN / UIN</label>
                      <input className={cn(inputCls, 'uppercase')} disabled={f.sameAsConsignee} value={ship.gstin} onChange={e => set('shipGstin', e.target.value.toUpperCase())} />
                    </div>
                  </div>
                </div>
              </Card>
              <datalist id="dc-states">{GST_STATES.map(s => <option key={s.code} value={s.name} />)}</datalist>
            </div>

            {/* D */}
            <Card title="D · Items" right={
              <div className="flex gap-2">
                <button type="button" onClick={() => setRows(prev => [...prev, newRow()])}
                  className="h-8 px-3 rounded-lg text-xs font-semibold border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center gap-1">
                  <Plus className="w-3.5 h-3.5" /> Custom item
                </button>
                <button type="button" onClick={() => setPickerOpen(true)}
                  className="h-8 px-3 rounded-lg text-xs font-semibold border border-dashed border-violet-400 text-violet-700 dark:text-violet-300 bg-violet-50 dark:bg-violet-950/30 hover:bg-violet-100 inline-flex items-center gap-1">
                  <PackagePlus className="w-3.5 h-3.5" /> Add item
                </button>
              </div>
            }>
              <div className="overflow-x-auto -mx-4 sm:mx-0">
                <table className="w-full min-w-[900px] table-fixed text-sm">
                  <thead>
                    <tr className="bg-zinc-50 dark:bg-zinc-800/60 text-[11px] uppercase tracking-wide text-zinc-500">
                      <th className="text-left font-semibold px-2 py-2 w-12">S.N.</th>
                      <th className="text-left font-semibold px-2 py-2">Item name</th>
                      <th className="text-left font-semibold px-2 py-2 w-48">Serial No.</th>
                      <th className="text-left font-semibold px-2 py-2 w-[76px]">HSN</th>
                      <th className="text-right font-semibold px-2 py-2 w-16">Qty</th>
                      <th className="text-right font-semibold px-2 py-2 w-24">Unit Price</th>
                      <th className="text-right font-semibold px-2 py-2 w-20">Discount</th>
                      <th className="text-right font-semibold px-2 py-2 w-28">Amount</th>
                      <th className="w-8" />
                    </tr>
                  </thead>
                  <tbody>
                    {rows.length === 0 && (
                      <tr><td colSpan={9} className="text-center text-sm text-zinc-400 py-8">
                        No items yet. Click <b>Add item</b> to pick from inventory, or <b>Custom item</b> for a patient&apos;s hearing aid.
                      </td></tr>
                    )}
                    {rows.map((r, i) => (
                      <tr key={r.key} className="border-b border-zinc-100 dark:border-zinc-800 align-top">
                        <td className="px-2 py-2 text-zinc-500 pt-4">{i + 1}</td>
                        <td className="px-2 py-2">
                          <input className={cn(inputCls, 'font-medium')} value={r.productName} placeholder="Item name"
                            onChange={e => updateRow(r.key, { productName: e.target.value })} />
                        </td>
                        <td className="px-2 py-2">
                          <div className="flex gap-1">
                            <input className={cn(inputCls, 'px-2')} value={r.serialNumbers ?? ''} placeholder="e.g. DKS3747 / DKS3742"
                              onChange={e => updateRow(r.key, { serialNumbers: e.target.value })} />
                            {r.productId && (
                              <button type="button" title="Pick serial numbers" onClick={() => setSerialRow(r)}
                                className="h-9 w-9 shrink-0 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 inline-flex items-center justify-center">
                                <ListChecks className="w-4 h-4 text-zinc-500" />
                              </button>
                            )}
                          </div>
                        </td>
                        <td className="px-2 py-2"><input className={cn(inputCls, 'px-2')} value={r.hsnCode ?? ''} onChange={e => updateRow(r.key, { hsnCode: e.target.value })} /></td>
                        <td className="px-2 py-2"><input type="number" min={1} step={1} className={numCls} value={r.quantity} onChange={e => updateRow(r.key, { quantity: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} /></td>
                        <td className="px-2 py-2"><input type="number" min={0} step="0.01" className={numCls} value={r.unitPrice} onChange={e => updateRow(r.key, { unitPrice: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} /></td>
                        <td className="px-2 py-2"><input type="number" min={0} step="0.01" className={numCls} value={r.discount} onChange={e => updateRow(r.key, { discount: e.target.value === '' ? ('' as unknown as number) : Number(e.target.value) })} /></td>
                        <td className="px-2 py-2 text-right font-semibold text-zinc-900 dark:text-zinc-100 pt-4 whitespace-nowrap">{inr(lineAmount(r))}</td>
                        <td className="px-1 py-2 pt-3">
                          <button type="button" onClick={() => removeRow(r.key)} aria-label="Remove item" className="w-7 h-7 rounded-md text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30 inline-flex items-center justify-center">
                            <X className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    ))}
                    {rows.length > 0 && (
                      <tr className="bg-zinc-50 dark:bg-zinc-800/40 font-semibold text-zinc-900 dark:text-zinc-100">
                        <td />
                        <td className="px-2 py-2.5" colSpan={3}>Total</td>
                        <td className="px-2 py-2.5 text-right">{totals.qty}</td>
                        <td />
                        <td className="px-2 py-2.5 text-right">{inr(totals.discount)}</td>
                        <td className="px-2 py-2.5 text-right">{inr(totals.value)}</td>
                        <td />
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </div>

          {/* Sidebar */}
          <div className="space-y-5 xl:sticky xl:top-4">
            <Card title="Summary">
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between"><dt className="text-zinc-500">Total items</dt><dd className="font-semibold">{totals.items} (Qty {totals.qty})</dd></div>
                <div className="flex justify-between"><dt className="text-zinc-500">Discount</dt><dd className="font-semibold">{inr(totals.discount)}</dd></div>
                <div className="border-t border-zinc-100 dark:border-zinc-800 pt-3 flex items-center justify-between">
                  <dt className="font-semibold text-zinc-900 dark:text-zinc-100">Total Approx Value</dt>
                  <dd className="text-2xl font-bold text-violet-700 dark:text-violet-300">{inr(totals.value)}</dd>
                </div>
              </dl>
              <p className="mt-3 rounded-lg bg-zinc-50 dark:bg-zinc-800/60 px-3 py-2 text-xs text-zinc-600 dark:text-zinc-400">
                In words: <b className="text-zinc-800 dark:text-zinc-200">{amountInWords(totals.value)}</b>
              </p>
            </Card>

            <Card title="Status">
              <label className={labelCls}>Status</label>
              <select className={inputCls} value={f.status} onChange={e => set('status', e.target.value as ChallanStatus)}>
                {STATUSES.map(s => <option key={s} value={s}>{STATUS_META[s].label}</option>)}
              </select>
              <p className="text-[11px] text-zinc-500 mt-2">
                &quot;Save &amp; Generate PDF&quot; marks a Draft as <b>In transit</b>. A challan never changes stock.
              </p>
            </Card>

            <Card title="Footer">
              <div className="space-y-3">
                <div>
                  <label className={labelCls}>Remarks / Notes</label>
                  <textarea rows={3} className={cn(inputCls, 'h-auto py-2 resize-none')} value={f.remarks} placeholder="e.g. Sent for repair, return after service."
                    onChange={e => set('remarks', e.target.value)} />
                </div>
                <div>
                  <label className={labelCls}>Authorised Signatory</label>
                  <input className={inputCls} value={f.signatory} onChange={e => set('signatory', e.target.value)} placeholder="Limra Speech and Hearing Clinic" />
                  <p className="text-[11px] text-zinc-500 mt-1">The signature image comes from Invoice Settings.</p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </div>

      {pickerOpen && <ProductPicker branchId={f.branchId || undefined} onPick={addProduct} onClose={() => setPickerOpen(false)} />}
      {serialRow?.productId && (
        <SerialPicker productId={serialRow.productId} productName={serialRow.productName} branchId={f.branchId || undefined}
          current={serialRow.serialNumbers ?? ''} onClose={() => setSerialRow(null)}
          onDone={serials => updateRow(serialRow.key, { serialNumbers: serials.join(' / ') })} />
      )}
    </div>
  )
}
