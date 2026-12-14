'use client'

import { useState, useRef, useCallback, useEffect } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { createInvoice, getNextInvoiceNumber, getProductsInStock } from '@/services/invoice.service'
import type { CreateInvoicePayload, InvoiceStatus, InvoiceType } from '@/types/invoices.types'
import { InvoiceTypeSelect, InvoiceStatusSelect, PaymentStatusBox, statusHint } from '../_components/InvoiceTypeStatus'
import { productsService } from '@/services/products.service'
import { serialService } from '@/services/serial.service'
import { dealersService } from '@/services/dealers.service'
import { useAuthStore } from '@/store/auth.store'
import type { ProductInStock } from '@/services/stock-transfer.service'
import type { SerialNumber } from '@/types/serial.types'
import type { AssignedProduct, Dealer } from '@/types/dealers.types'
import settingsService from '@/services/settings.service'
import PlaceOfSupplySelect from '../_components/PlaceOfSupplySelect'
import { stateCodeFromGSTIN, stateCodeFromName, placeOfSupplyLabel } from '@/lib/gstStates'
import {
  Plus, Trash2, Search, ChevronLeft, Loader2, X, Hash,
  ChevronDown, ChevronUp, Building2, CheckCircle2, AlertCircle,
} from 'lucide-react'
import AddProductPicker from '../_components/AddProductPicker'
import { useQueryClient } from '@tanstack/react-query'
import { broadcastInventoryChanged } from '@/hooks/useInventoryRefresh'
import { newUid, todayYMD, endOfMonthYMD, moveIndex, useRowReorder, RowReorderControls } from '../_components/invoiceLineUtils'

// ── Types ────────────────────────────────────────────────────────────────────
interface AvailableSerial {
  id: string             // real UUID ya "hist_xxx_yyy" (manual)
  serialNumber: string
  status: string
  productId?: string
  branchId?: string
  createdAt?: string
  updatedAt?: string
}

interface LineItem {
  uid: string                  // stable React key — survives reordering
  maxQty?: number              // available stock for this row (caps quantity)
  productId: string | null     
  productName: string
  sku: string
  description: string      
  mrp: number     
  quantity: number
  sellingPrice: number
  gstRate: number
  hasSerialNumbers: boolean
  availableSerials: AvailableSerial[]
  serialsLoading: boolean
  selectedSerialIds: string[]
  showSerials: boolean
  isDealerSerial?: boolean   // dealer mode mein serials dealer ke hain
  isManualProduct?: boolean  // true = productId null, free-text product
}

const emptyItem = (): LineItem => ({
  uid: newUid(),
  productId: '', productName: '', sku: '',
  description: '', mrp: 0,               // 👈 NEW
  quantity: 1, sellingPrice: 0, gstRate: 0,
  hasSerialNumbers: false,
  availableSerials: [], serialsLoading: false,
  selectedSerialIds: [], showSerials: false,
  isDealerSerial: false, isManualProduct: false,
})

const emptyManualItem = (): LineItem => ({
  uid: newUid(),
  productId: null, productName: '', sku: '',
  description: '', mrp: 0,               // 👈 NEW
  quantity: 1, sellingPrice: 0, gstRate: 0,
  hasSerialNumbers: false,
  availableSerials: [], serialsLoading: false,
  selectedSerialIds: [], showSerials: false,
  isDealerSerial: false, isManualProduct: true,
})

const inputCls = `w-full px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg
  bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white
  placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors`

// ═════════════════════════════════════════════════════════════════════════════
export default function CreateInvoicePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { user } = useAuthStore()

  const dealerIdFromUrl = searchParams.get('dealerId')

  const [dealers,          setDealers]          = useState<Dealer[]>([])
  const [dealersLoading,   setDealersLoading]   = useState(false)
  const [selectedDealerId, setSelectedDealerId] = useState<string>(dealerIdFromUrl ?? '')
  const [selectedDealer,   setSelectedDealer]   = useState<Dealer | null>(null)
  const [dealerSearch,     setDealerSearch]      = useState('')
  const [showDealerDrop,   setShowDealerDrop]   = useState(false)
  const [unbilledLoading,  setUnbilledLoading]  = useState(false)
  const [assignedProducts, setAssignedProducts] = useState<AssignedProduct[]>([])
const [showProductPicker, setShowProductPicker] = useState(false)
  const isDealerMode = !!selectedDealerId

  const [customerName,    setCustomerName]    = useState('')
  const [customerPhone,   setCustomerPhone]   = useState('')
  const [customerEmail,   setCustomerEmail]   = useState('')
  const [customerAddress, setCustomerAddress] = useState('')
  const [customerGST,     setCustomerGST]     = useState('')
  // Place of supply: follows the customer's GSTIN (or the dealer's state) until
  // the user picks one; '' means the branch default from Invoice Settings.
  const [placeOfSupplyCode, setPlaceOfSupplyCode] = useState('')
  const [posTouched,        setPosTouched]        = useState(false)
  const [branchPos,         setBranchPos]         = useState('')
  const [date,    setDate]    = useState(todayYMD())
  // Due date defaults to the last day of the invoice month and follows the
  // invoice date until the user picks one explicitly.
  const [dueDate, setDueDate] = useState(endOfMonthYMD(todayYMD()))
  const [dueDateTouched, setDueDateTouched] = useState(false)
  const queryClient = useQueryClient()
  // Idempotency key: a double-click / retried submit can never create (and
  // deduct stock for) the same invoice twice.
  const clientRequestId = useRef(newUid())
  const [discount, setDiscount] = useState(0)
  const [notes,   setNotes]   = useState('')

  const [items, setItems] = useState<LineItem[]>([emptyItem()])

  const [productSearch,  setProductSearch]  = useState<string[]>([''])
  const [productResults, setProductResults] = useState<ProductInStock[][]>([[]])
  const [showDropdown,   setShowDropdown]   = useState<boolean[]>([false])
  const [dropLoading,    setDropLoading]    = useState<boolean[]>([false])
  const searchTimers = useRef<ReturnType<typeof setTimeout>[]>([])

  const [submitting, setSubmitting] = useState(false)
  const [error,      setError]      = useState('')
  const [modesLoading, setModesLoading] = useState(true)
  const [paymentModes, setPaymentModes] = useState<string[]>(['Cash'])
  const [paymentMode,  setPaymentMode]  = useState<string>('Cash')
  const [invoiceNumber, setInvoiceNumber] = useState('')
  const [invoiceType, setInvoiceType] = useState<InvoiceType>('TAX_INVOICE')
  const [status, setStatus] = useState<InvoiceStatus>('PAID')
  const billOfSupply = invoiceType === 'BILL_OF_SUPPLY'

  // Load dealers
  useEffect(() => {
    setDealersLoading(true)
    dealersService.getAll({ limit: 200 })
      .then(res => setDealers(res.data ?? []))
      .catch(() => {})
      .finally(() => setDealersLoading(false))
  }, [])

  // URL se dealerId aaya hai toh auto-load
  useEffect(() => {
    if (!dealerIdFromUrl) return
    dealersService.getById(dealerIdFromUrl)
      .then(res => {
        const d = res.data
        setSelectedDealer(d)
        setSelectedDealerId(d.id)
        setDealerSearch(d.name)
        prefillCustomerFromDealer(d)
        loadDealerProducts(d.id)
      })
      .catch(() => {})
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dealerIdFromUrl])

  useEffect(() => {
    settingsService.getSettings(user?.branchId ?? null)
      .then(s => {
        setBranchPos(placeOfSupplyLabel({}, s as any))
        if ((s as any).customPaymentModes?.length) {
          setPaymentModes((s as any).customPaymentModes)
          setPaymentMode((s as any).customPaymentModes[0])
        }
      })
      .catch(() => {})
      .finally(() => setModesLoading(false))
  }, [user?.branchId])

  useEffect(() => {
    if (posTouched) return
    setPlaceOfSupplyCode(stateCodeFromGSTIN(customerGST) || stateCodeFromName(selectedDealer?.state))
  }, [customerGST, selectedDealer, posTouched])

  const prefillCustomerFromDealer = (d: Dealer) => {
    setCustomerName(d.name)
    setCustomerPhone(d.phone ?? '')
    setCustomerEmail(d.email ?? '')
    setCustomerAddress(d.address ?? '')
    setCustomerGST(d.gstNumber ?? '')
  }

  // ── Dealer unbilled stock fetch + items pre-fill ──────────────────────────
 const loadDealerProducts = async (dealerId: string) => {
  setUnbilledLoading(true)
  try {
    const res = await dealersService.getAssignedProducts(dealerId)
    setAssignedProducts(res?.data?.products ?? [])
  } catch {
    setAssignedProducts([])
  } finally {
    setUnbilledLoading(false)
  }
  setItems([])
  setProductSearch([])
  setProductResults([])
  setShowDropdown([])
  setDropLoading([])
}

  const handleSelectDealer = (dealer: Dealer) => {
    setSelectedDealer(dealer)
    setSelectedDealerId(dealer.id)
    setDealerSearch(dealer.name)
    setShowDealerDrop(false)
    prefillCustomerFromDealer(dealer)
   loadDealerProducts(dealer.id)
  }

  const clearDealer = () => {
    setSelectedDealer(null)
    setSelectedDealerId('')
    setDealerSearch('')
    setCustomerName('')
    setCustomerPhone('')
    setCustomerEmail('')
    setCustomerAddress('')
    setCustomerGST('')
    setItems([emptyItem()])
    setProductSearch([''])
    setProductResults([[]])
    setShowDropdown([false])
    setDropLoading([false])
  }

  const filteredDealers = dealers.filter(d =>
    d.name.toLowerCase().includes(dealerSearch.toLowerCase()) ||
    (d.phone ?? '').includes(dealerSearch)
  )

  // ── Totals — gstRate 0 wale items GST contribute nahi karenge ────────────
  const subtotal  = items.reduce((s, it) => s + it.sellingPrice * it.quantity, 0)
  const gstAmount = billOfSupply ? 0 : items.reduce((s, it) => {
    if (!it.gstRate || it.gstRate <= 0) return s
    return s + (it.sellingPrice * it.quantity * it.gstRate) / 100
  }, 0)
  const total = subtotal + gstAmount - discount
  const fmt = (n: number) => new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2 }).format(n)

  // ── Product search (non-dealer mode) ─────────────────────────────────────
  const fetchProducts = useCallback(async (query: string, idx: number) => {
    setDropLoading(prev => { const n = [...prev]; n[idx] = true; return n })
    try {
      const res = await getProductsInStock({ search: query || undefined, branchId: user?.branchId ?? undefined })
      setProductResults(prev => { const n = [...prev]; n[idx] = res ?? []; return n })
    } catch {
      setProductResults(prev => { const n = [...prev]; n[idx] = []; return n })
    } finally {
      setDropLoading(prev => { const n = [...prev]; n[idx] = false; return n })
    }
  }, [user?.branchId])

  const handleSearchChange = (idx: number, val: string) => {
    setProductSearch(prev => { const n = [...prev]; n[idx] = val; return n })
    setShowDropdown(prev => { const n = [...prev]; n[idx] = true; return n })
    clearTimeout(searchTimers.current[idx])
    searchTimers.current[idx] = setTimeout(() => fetchProducts(val, idx), 300)
  }

  const handleFocus = (idx: number) => {
    setShowDropdown(prev => { const n = [...prev]; n[idx] = true; return n })
    // Always refetch: stock changes between rows/invoices, so a cached list could
    // offer products that have since sold out.
    fetchProducts(productSearch[idx] ?? '', idx)
  }

  const handleBlur = (idx: number) => {
    setTimeout(() => {
      setShowDropdown(prev => { const n = [...prev]; n[idx] = false; return n })
    }, 200)
  }

  const selectProduct = async (idx: number, product: ProductInStock) => {
    setItems(prev => {
      const n = [...prev]
      n[idx] = {
        ...n[idx],
        productId:         product.id,
        productName:       product.name,
        sku:               product.sku,
        description:       (product as any).description ?? '', 
        mrp:               product.mrp ?? 0,            
        sellingPrice:      product.sellingPrice ?? 0,
        gstRate:           product.gstRate ?? 0,
        hasSerialNumbers:  product.hasSerialNumbers,
        selectedSerialIds: [],
        availableSerials:  [],
        showSerials:       product.hasSerialNumbers,
        serialsLoading:    product.hasSerialNumbers,
        isDealerSerial:    false,
        isManualProduct:   false,
        maxQty:            product.currentStock,
        quantity:          Math.min(Math.max(1, n[idx].quantity || 1), product.currentStock || 1),
      }
      return n
    })
    setProductSearch(prev => { const n = [...prev]; n[idx] = product.name; return n })
    setShowDropdown(prev => { const n = [...prev]; n[idx] = false; return n })

    if (product.hasSerialNumbers) {
      try {
        const serials = await serialService.getAvailable(product.id, user?.branchId ?? undefined)
        setItems(prev => {
          const n = [...prev]
          // Stock recorded without serial numbers (legacy / bulk upload): sell by
          // quantity — the backend only allows the unserialised units.
          n[idx] = serials.length
            ? { ...n[idx], availableSerials: serials, serialsLoading: false, quantity: 0 }
            : { ...n[idx], availableSerials: [], serialsLoading: false, hasSerialNumbers: false, showSerials: false }
          return n
        })
      } catch {
        setItems(prev => {
          const n = [...prev]
          n[idx] = { ...n[idx], serialsLoading: false }
          return n
        })
      }
    }
  }

  const toggleSerial = (itemIdx: number, serialId: string) => {
    setItems(prev => {
      const n = [...prev]
      const item = n[itemIdx]
      const has = item.selectedSerialIds.includes(serialId)
      const updated = has
        ? item.selectedSerialIds.filter(id => id !== serialId)
        : [...item.selectedSerialIds, serialId]
      n[itemIdx] = { ...item, selectedSerialIds: updated, quantity: updated.length || 1 }
      return n
    })
  }

  const handleAddProductFromPicker = (p: AssignedProduct) => {
  const mappedSerials: AvailableSerial[] = (p.serials ?? [])
    .filter(s => !s.billed)
    .map(s => ({
      id: s.id,
      serialNumber: s.serialNumber,
      status: s.type === 'manual' ? 'MANUAL' : s.type === 'dealer_historical' ? 'DEALER_HISTORICAL' : 'TRANSFERRED',
      productId: p.productId ?? undefined,
    }))

  const newItem: LineItem = {
    uid: newUid(),
    maxQty: p.quantity,
    productId: p.productId ?? null,
    productName: p.productName,
    sku: p.sku ?? '',
     description: '',          
     mrp: p.mrp ?? 0,
    quantity: p.hasSerialNumbers ? 0 : 1,
    sellingPrice: p.sellingPrice ?? 0,
    gstRate: p.gstRate ?? 0,
    hasSerialNumbers: p.hasSerialNumbers || mappedSerials.length > 0,
    selectedSerialIds: [],
    availableSerials: mappedSerials,
    serialsLoading: false,
    showSerials: false,
    isDealerSerial: true,
    isManualProduct: !p.productId,
  }

  setItems(prev => [...prev, newItem])
  setProductSearch(prev => [...prev, p.productName])
  setProductResults(prev => [...prev, []])
  setShowDropdown(prev => [...prev, false])
  setDropLoading(prev => [...prev, false])
}

const addRow = () => {
  if (isDealerMode) {
    setShowProductPicker(true)
    return
  }
  setItems(p => [...p, emptyItem()])
  setProductSearch(p => [...p, ''])
  setProductResults(p => [...p, []])
  setShowDropdown(p => [...p, false])
  setDropLoading(p => [...p, false])
}

const addManualRow = () => {
  setItems(p => [...p, emptyManualItem()])
  setProductSearch(p => [...p, ''])
  setProductResults(p => [...p, []])
  setShowDropdown(p => [...p, false])
  setDropLoading(p => [...p, false])
}

  // Reorder a line (drag-and-drop or up/down). All per-row arrays move together.
  const moveRow = (from: number, to: number) => {
    setItems(p => moveIndex(p, from, to))
    setProductSearch(p => moveIndex(p, from, to))
    setProductResults(p => moveIndex(p, from, to))
    setShowDropdown(p => moveIndex(p, from, to))
    setDropLoading(p => moveIndex(p, from, to))
  }
  const { rowProps, handleProps } = useRowReorder(moveRow)

  const removeRow = (idx: number) => {
    if (items.length === 1) return
    setItems(p => p.filter((_, i) => i !== idx))
    setProductSearch(p => p.filter((_, i) => i !== idx))
    setProductResults(p => p.filter((_, i) => i !== idx))
    setShowDropdown(p => p.filter((_, i) => i !== idx))
    setDropLoading(p => p.filter((_, i) => i !== idx))
  }

const updateItem = (idx: number, field: keyof LineItem, val: number | string) => {
  setItems(prev => {
    const n = [...prev]
    const item: any = { ...n[idx], [field]: val }

    // Never allow more than is available (e.g. only 2 left -> max 2).
    if (field === 'quantity' && !item.hasSerialNumbers && item.maxQty != null && !item.isManualProduct) {
      item.quantity = Math.min(Math.max(0, Math.floor(Number(val)) || 0), item.maxQty)
    }

    if (field === 'quantity' && item.hasSerialNumbers && !item.isManualProduct) {
      const qty = Math.max(0, Math.floor(Number(val)))
      if (item.selectedSerialIds.length > qty) {
        item.selectedSerialIds = item.selectedSerialIds.slice(0, qty)
      } else if (item.selectedSerialIds.length < qty) {
        const remaining = qty - item.selectedSerialIds.length
        const unselected = item.availableSerials
          .filter((s: AvailableSerial) => !item.selectedSerialIds.includes(s.id))
          .slice(0, remaining)
          .map((s: AvailableSerial) => s.id)
        item.selectedSerialIds = [...item.selectedSerialIds, ...unselected]
      }
    }

    n[idx] = item
    return n
  })
}

  // ── Submit ────────────────────────────────────────────────────────────────
  const handleSubmit = async () => {
    setError('')

    if (!customerName.trim()) { setError('Customer name is required.'); return }
    if (!items.length) { setError('Add at least one item.'); return }
    if (dueDate && dueDate < date) { setError('Due date cannot be earlier than the invoice date.'); return }

    // Validation — dealer mode mein manual products (productId null) allowed hain
    for (const it of items) {
  if (it.isManualProduct) {
    if (!it.productName.trim()) {
      setError('Please enter a name for the manual item.')
      return
    }
    continue // manual item ke liye baaki checks skip
  }
  if (!isDealerMode && !it.productId) {
    setError('Please select a product for all rows.')
    return
  }
  if (isDealerMode && !it.productId && !it.productName) {
    setError('Product name missing for one or more items.')
    return
  }
  if (it.hasSerialNumbers && it.selectedSerialIds.length === 0) {
    setError(`Select serial numbers for "${it.productName}".`)
    return
  }
  if (!it.quantity || it.quantity <= 0) {
    setError(`Enter a quantity for "${it.productName}".`)
    return
  }
  if (it.maxQty != null && !it.hasSerialNumbers && it.quantity > it.maxQty) {
    setError(`Only ${it.maxQty} unit(s) of "${it.productName}" available.`)
    return
  }
}

    setSubmitting(true)
    try {
      const payload: CreateInvoicePayload = {
        branchId: user?.branchId ?? '',
        ...(invoiceNumber.trim() && { invoiceNumber: invoiceNumber.trim() }),
        customerName, customerPhone, customerEmail, customerAddress,
        customerGST: customerGST || undefined,
        placeOfSupplyCode,
        date, dueDate, discount,
        clientRequestId: clientRequestId.current,
        notes: notes || undefined,
        paymentMode,
        invoiceType, status,
        ...(selectedDealerId && { dealerId: selectedDealerId }),
        items: items.map(it => ({
          // Manual product ke liye productId null bhejo — backend handle karega
          productId:       it.productId || null,
          productName:     it.productName,  
          description:     it.description || undefined,   
          mrp:             it.mrp || undefined,     
          quantity:        it.quantity,
          sellingPrice:    it.sellingPrice,
          gstRate:         billOfSupply ? 0 : it.gstRate,
          serialNumberIds: it.selectedSerialIds.length ? it.selectedSerialIds : undefined,
        })),
      }
      const inv = await createInvoice(payload)
      // Dealer "in hand", dashboards and stock lists refresh immediately.
      broadcastInventoryChanged(queryClient, { branchId: payload.branchId, dealerId: selectedDealerId || null, reason: 'invoice_created' })
      router.push(`/dashboard/invoices/${inv.id}`)
    } catch (e: any) {
      setError(e?.response?.data?.message ?? 'Failed to create invoice.')
      setSubmitting(false)
    }
  }


  useEffect(() => {
  if (!user?.branchId) return
  getNextInvoiceNumber(user.branchId)
    .then(num => setInvoiceNumber(num))
    .catch(() => {})
}, [user?.branchId])

  // ═══════════════════════════════════════════════════════════════════════════
  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
      <div className="max-w-5xl mx-auto px-4 py-6 sm:px-6">

        {/* Header */}
        <div className="flex items-center gap-4 mb-6">
          <button onClick={() => router.back()}
            className="p-2 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-500 transition-colors">
            <ChevronLeft size={20} />
          </button>
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isDealerMode ? 'Create Dealer Invoice' : 'Create Invoice'}
            </h1>
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isDealerMode
                ? `Billing unbilled stock for ${selectedDealer?.name}`
                : 'Fill details and generate invoice'}
            </p>
          </div>
        </div>

        {error && (
          <div className="mb-4 flex items-center gap-2 bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
            <X size={15} className="flex-shrink-0" />{error}
          </div>
        )}

        <div className="space-y-4">

          {/* Invoice date */}
       {/* Invoice date */}
<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
  <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-4">Invoice Details</h2>
  <div className="flex gap-4 flex-wrap">
    <div className="w-52">
      <label className="block text-xs font-medium text-gray-500 mb-1">Invoice Date</label>
      <input type="date" value={date}
        onChange={e => {
          const v = e.target.value
          setDate(v)
          if (!dueDateTouched && v) setDueDate(endOfMonthYMD(v))
        }}
        className={inputCls} />
    </div>
    <div className="w-52">
      <label className="block text-xs font-medium text-gray-500 mb-1">
        Due Date <span className="text-gray-400 font-normal">(payment)</span>
      </label>
      <input type="date" value={dueDate} min={date}
        onChange={e => { setDueDate(e.target.value); setDueDateTouched(true) }}
        className={`${inputCls} ${dueDate && dueDate < date ? 'border-red-400 ring-1 ring-red-300' : ''}`} />
      {dueDateTouched && (
        <button type="button" onClick={() => { setDueDate(endOfMonthYMD(date)); setDueDateTouched(false) }}
          className="mt-1 text-[11px] text-indigo-600 hover:underline">Reset to month end</button>
      )}
    </div>
    <div className="w-52">
      <label className="block text-xs font-medium text-gray-500 mb-1">
        Invoice Number <span className="text-gray-400 font-normal">(optional)</span>
      </label>
      <input
        value={invoiceNumber}
        onChange={e => setInvoiceNumber(e.target.value)}
        placeholder="Auto-generated if left blank"
        className={inputCls}
      />
    </div>
    <div className="w-72">
      <label className="block text-xs font-medium text-gray-500 mb-1">
        Place of Supply <span className="text-gray-400 font-normal">(state where sold)</span>
      </label>
      <PlaceOfSupplySelect value={placeOfSupplyCode} branchDefault={branchPos} className={inputCls}
        onChange={code => { setPlaceOfSupplyCode(code); setPosTouched(true) }} />
    </div>
    <div className="w-52">
      <label className="block text-xs font-medium text-gray-500 mb-1">Invoice Type</label>
      <InvoiceTypeSelect value={invoiceType} onChange={setInvoiceType} className={inputCls} />
    </div>
    <div className="w-52">
      <label className="block text-xs font-medium text-gray-500 mb-1">Status</label>
      <InvoiceStatusSelect value={status} onChange={setStatus} className={inputCls} />
    </div>
  </div>
  <p className="mt-2 text-[11px] text-gray-400">
    {billOfSupply ? 'Bill of Supply: no GST is charged on this invoice. ' : ''}{statusHint(status)}
  </p>
</div>

          {/* Dealer (optional) */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest flex items-center gap-2">
                <Building2 size={13} /> Dealer
                <span className="normal-case tracking-normal font-normal text-gray-400">
                  (optional — dealer select karo to unke unbilled products auto-fill honge)
                </span>
              </h2>
              {selectedDealer && (
                <button onClick={clearDealer} className="text-xs text-gray-400 hover:text-red-500 transition-colors flex items-center gap-1">
                  <X size={12} /> Clear
                </button>
              )}
            </div>

            {selectedDealer ? (
              <div className="flex items-center gap-3 px-4 py-3 bg-indigo-50 dark:bg-indigo-900/20 border border-indigo-200 dark:border-indigo-800 rounded-xl">
                <CheckCircle2 size={16} className="text-indigo-600 dark:text-indigo-400 shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-100">{selectedDealer.name}</p>
                  {selectedDealer.phone && <p className="text-xs text-indigo-500">{selectedDealer.phone}</p>}
                </div>
                {unbilledLoading && (
                  <div className="flex items-center gap-1.5 text-xs text-indigo-500">
                    <Loader2 size={12} className="animate-spin" /> Loading unbilled stock...
                  </div>
                )}
              </div>
            ) : (
              <div className="relative">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10" />
                <input
                  value={dealerSearch}
                  onChange={e => { setDealerSearch(e.target.value); setShowDealerDrop(true) }}
                  onFocus={() => setShowDealerDrop(true)}
                  onBlur={() => setTimeout(() => setShowDealerDrop(false), 200)}
                  placeholder={dealersLoading ? 'Loading dealers...' : 'Search dealer by name or phone...'}
                  disabled={dealersLoading}
                  className={`${inputCls} pl-9`}
                />
                {showDealerDrop && filteredDealers.length > 0 && (
                  <div className="absolute z-[100] top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800
                    border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl max-h-56 overflow-y-auto">
                    {filteredDealers.map(d => (
                      <div key={d.id} onMouseDown={() => handleSelectDealer(d)}
                        className="px-3 py-2.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 cursor-pointer
                          border-b border-gray-50 dark:border-gray-700/50 last:border-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white">{d.name}</p>
                        {(d.phone || d.city) && (
                          <p className="text-xs text-gray-400 mt-0.5">{[d.phone, d.city].filter(Boolean).join(' · ')}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}
                {showDealerDrop && dealerSearch && filteredDealers.length === 0 && (
                  <div className="absolute z-[100] top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800
                    border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg px-3 py-4 text-xs text-gray-400 text-center">
                    No dealers found
                  </div>
                )}
              </div>
            )}
            {selectedDealer && <PaymentStatusBox value={status} onChange={setStatus} />}
          </div>

          {/* Customer */}
          <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
            <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest mb-4">Customer Details</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { label: 'Name *',     val: customerName,    fn: setCustomerName,    ph: 'Customer name' },
                { label: 'Phone',      val: customerPhone,   fn: setCustomerPhone,   ph: 'Phone number' },
                { label: 'Email',      val: customerEmail,   fn: setCustomerEmail,   ph: 'Email (optional)' },
                { label: 'GST Number', val: customerGST,     fn: setCustomerGST,     ph: 'GSTIN (optional)' },
              ].map(f => (
                <div key={f.label}>
                  <label className="block text-xs font-medium text-gray-500 mb-1">{f.label}</label>
                  <input value={f.val} onChange={e => f.fn(e.target.value)} placeholder={f.ph} className={inputCls} />
                </div>
              ))}
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-gray-500 mb-1">Address</label>
                <textarea value={customerAddress} onChange={e => setCustomerAddress(e.target.value)}
                  placeholder="Customer address" rows={2} className={`${inputCls} resize-none`} />
              </div>
            </div>
          </div>

          {/* Items */}
        {/* Items */}
<div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
  <div className="flex items-center justify-between mb-4">
    <h2 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-widest">Items</h2>
  </div>

  {unbilledLoading ? (
    <div className="flex items-center gap-2 py-8 text-sm text-gray-400 justify-center">
      <Loader2 size={16} className="animate-spin" /> Loading dealer's products...
    </div>
  ) : isDealerMode && items.length === 0 ? (
    <div className="py-10 text-center text-sm text-gray-400">
      <p className="font-medium text-gray-500 dark:text-gray-400 mb-1">Koi product add nahi hua</p>
      <p className="text-xs mb-3">Neeche "Add Product" se dealer ka koi bhi product select karo.</p>
      <button onClick={() => setShowProductPicker(true)}
        className="inline-flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 font-medium">
        <Plus size={15} /> Add Product
      </button>
    </div>
  ) : (
    <>
     <div className="space-y-3">
                  {items.map((item, idx) => (
                    <div key={item.uid} data-line-row {...rowProps(idx)}
                      className="border border-gray-100 dark:border-gray-800 rounded-xl overflow-visible transition-colors
                        data-[drag-over=true]:border-indigo-400 data-[drag-over=true]:bg-indigo-50/40 dark:data-[drag-over=true]:bg-indigo-900/10">

                      {/* Row */}
                      <div className="grid gap-3 p-3 items-start"
                        style={{ gridTemplateColumns: '24px 1fr 70px 90px 110px 70px 100px 36px' }}>

                        <RowReorderControls index={idx} count={items.length} onMove={moveRow} handleProps={handleProps(idx)} />

                        {/* Product */}
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">
                            Product
                            {item.isDealerSerial && (
                              <span className="ml-2 text-[10px] bg-indigo-100 dark:bg-indigo-900/40 text-indigo-600 dark:text-indigo-400 px-1.5 py-0.5 rounded-full font-semibold">
                                {item.isManualProduct ? 'Manual Stock' : 'Dealer Stock'}
                              </span>
                            )}
                          </label>

                          {item.isManualProduct && !isDealerMode ? (
  // Normal-mode manual item — free text input
  <input
    value={item.productName}
    onChange={e => setItems(prev => {
      const n = [...prev]
      n[idx] = { ...n[idx], productName: e.target.value }
      return n
    })}
    placeholder="e.g. Physiotherapy Session"
    className={inputCls}
  />
) : isDealerMode && (item.productId || item.productName) ? (
  <div className="px-3 py-2 text-sm border border-gray-200 dark:border-gray-700 rounded-lg bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 font-medium">
    {item.productName}
  </div>
                          ) : (
                            // Normal mode — search
                            <div className="relative">
                              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none z-10" />
                              <input
                                value={productSearch[idx] ?? ''}
                                onChange={e => handleSearchChange(idx, e.target.value)}
                                onFocus={() => handleFocus(idx)}
                                onBlur={() => handleBlur(idx)}
                                placeholder="Search or click to browse..."
                                autoComplete="off"
                                className={`${inputCls} pl-8`}
                              />
                              {showDropdown[idx] && (
                                <div className="absolute z-[100] top-full left-0 right-0 mt-1 bg-white dark:bg-gray-800
                                  border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl max-h-60 overflow-y-auto">
                                  {dropLoading[idx] ? (
                                    <div className="flex items-center gap-2 px-3 py-4 text-xs text-gray-400">
                                      <Loader2 size={13} className="animate-spin" /> Loading products...
                                    </div>
                                  ) : (productResults[idx] ?? []).length === 0 ? (
                                    <div className="px-3 py-4 text-xs text-gray-400 text-center">No products found</div>
                                  ) : (
                                    (productResults[idx] ?? [])
                                      .filter(p => !items.some((it, j) => j !== idx && it.productId === p.id))
                                      .map(p => (
                                      <div key={p.id} onMouseDown={() => selectProduct(idx, p)}
                                        className="px-3 py-2.5 hover:bg-indigo-50 dark:hover:bg-indigo-900/30
                                          cursor-pointer border-b border-gray-50 dark:border-gray-700/50 last:border-0">
                                        <div className="flex items-center gap-2">
                                          <span className="font-medium text-gray-900 dark:text-white text-sm">{p.name}</span>
                                          {p.hasSerialNumbers && (
                                            <span className="flex items-center gap-0.5 text-[10px] bg-amber-100 dark:bg-amber-900/40
                                              text-amber-700 dark:text-amber-400 px-1.5 py-0.5 rounded-full font-semibold">
                                              <Hash size={9} /> Serial
                                            </span>
                                          )}
                                        </div>
                                        <div className="text-xs text-gray-400 mt-0.5">
                                          {p.sku} · ₹{fmt(p.sellingPrice ?? 0)} ·{' '}
                                          <span className={p.currentStock <= 2 ? 'text-amber-600 font-semibold' : 'text-emerald-600 font-semibold'}>
                                            {p.currentStock} available
                                          </span>
                                        </div>
                                      </div>
                                    ))
                                  )}
                                </div>
                              )}
                            </div>
                          )}
                          {item.sku && (
                            <div className="mt-1 text-xs text-gray-400 pl-1 truncate">{item.sku}</div>
                          )}
                        </div>

                        {/* Qty */}
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">Qty</label>
                          <input type="number" min={1}
                            max={item.maxQty ?? undefined}
                            value={item.quantity}
                            // Serial products: qty follows the selected serials
                            disabled={item.hasSerialNumbers && !item.isManualProduct}
                            onChange={e => updateItem(idx, 'quantity', Number(e.target.value))}
                            className={`${inputCls} text-center disabled:opacity-60 disabled:cursor-not-allowed`}
                          />
                          {item.maxQty != null && !item.isManualProduct && (
                            <div className="mt-1 text-[10px] text-gray-400 text-center whitespace-nowrap">of {item.maxQty}</div>
                          )}
                        </div>

                         {/* MRP — NEW, Rate se pehle */}
  <div>
    <label className="block text-xs font-medium text-gray-400 mb-1">MRP (₹)</label>
    <input type="number" min={0} step="0.01"
      value={item.mrp}
      onChange={e => updateItem(idx, 'mrp', Number(e.target.value))}
      className={inputCls}
    />
  </div>

                        {/* Rate */}
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">Rate (₹)</label>
                          <input type="number" min={0} step="0.01"
                            value={item.sellingPrice}
                            onChange={e => updateItem(idx, 'sellingPrice', Number(e.target.value))}
                            className={inputCls}
                          />
                        </div>

                        {/* GST% */}
                        <div>
                          {!billOfSupply && (<>
                          <label className="block text-xs font-medium text-gray-400 mb-1">GST%</label>
                          <input type="number" min={0} max={100}
                            value={item.gstRate}
                            onChange={e => updateItem(idx, 'gstRate', Number(e.target.value))}
                            className={`${inputCls} text-center`}
                          />
                          </>)}
                        </div>

                        {/* Amount */}
                        <div>
                          <label className="block text-xs font-medium text-gray-400 mb-1">Amount</label>
                          <div className="py-2 text-sm font-semibold text-gray-900 dark:text-white text-right pr-1">
                            ₹{fmt(item.sellingPrice * item.quantity)}
                          </div>
                        </div>

                        {/* Remove */}
                        <div className="pt-5">
                          <button onClick={() => removeRow(idx)} disabled={items.length === 1}
                            className="p-1.5 text-gray-400 hover:text-red-500 disabled:opacity-30 transition-colors rounded">
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </div>

                      {/* Description — NEW, row ke neeche full width */}
<div className="px-3 pb-3">
  <label className="block text-xs font-medium text-gray-400 mb-1">
    Description <span className="text-gray-300 font-normal">(invoice pe product ke neeche print hoga)</span>
  </label>
  <input
    value={item.description}
    onChange={e => updateItem(idx, 'description', e.target.value)}
    placeholder="e.g. Colour: Black, Warranty: 1 Year"
    className={inputCls}
  />
</div>

                      {/* Serial numbers */}
                      {item.hasSerialNumbers && (item.productId || item.isManualProduct) && (
                        <div className={`border-t ${item.isDealerSerial
                          ? 'border-indigo-100 dark:border-indigo-900/30 bg-indigo-50/60 dark:bg-indigo-900/10'
                          : 'border-amber-100 dark:border-amber-900/30 bg-amber-50/60 dark:bg-amber-900/10'
                        }`}>
                          <button
                            onClick={() => setItems(prev => {
                              const n = [...prev]
                              n[idx] = { ...n[idx], showSerials: !n[idx].showSerials }
                              return n
                            })}
                            className={`w-full flex items-center justify-between px-4 py-2.5 text-xs font-medium transition-colors
                              ${item.isDealerSerial
                                ? 'text-indigo-700 dark:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-900/20'
                                : 'text-amber-700 dark:text-amber-400 hover:bg-amber-50 dark:hover:bg-amber-900/20'
                              }`}
                          >
                            <span className="flex items-center gap-1.5">
                              <Hash size={13} />
                              {item.isDealerSerial ? 'Dealer Serial Numbers' : 'Serial Numbers'}
                              {item.selectedSerialIds.length > 0 && (
                                <span className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold ml-1 text-white
                                  ${item.isDealerSerial ? 'bg-indigo-600' : 'bg-amber-600'}`}>
                                  {item.selectedSerialIds.length} selected
                                </span>
                              )}
                            </span>
                            {item.showSerials ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
                          </button>

                          {item.showSerials && (
                            <div className="px-4 pb-3">
                              {item.serialsLoading ? (
                                <div className="flex items-center gap-2 py-3 text-xs text-gray-400">
                                  <Loader2 size={13} className="animate-spin" /> Loading serials...
                                </div>
                              ) : item.availableSerials.length === 0 ? (
                                <div className="py-3 text-xs text-gray-400">No available serial numbers.</div>
                              ) : (
                                <>
                                  {/* Select All / Clear All */}
                                  <div className="flex items-center gap-3 pb-2 pt-1">
                                    <button
                                      onClick={() => {
                                        const allIds = item.availableSerials.map(s => s.id)
                                        setItems(prev => {
                                          const n = [...prev]
                                          n[idx] = { ...n[idx], selectedSerialIds: allIds, quantity: allIds.length }
                                          return n
                                        })
                                      }}
                                      className="text-xs text-indigo-600 dark:text-indigo-400 hover:underline"
                                    >
                                      Select All ({item.availableSerials.length})
                                    </button>
                                    {item.selectedSerialIds.length > 0 && (
                                      <button
                                        onClick={() => setItems(prev => {
                                          const n = [...prev]
                                          n[idx] = { ...n[idx], selectedSerialIds: [], quantity: 0 }
                                          return n
                                        })}
                                        className="text-xs text-gray-400 hover:text-red-500"
                                      >
                                        Clear
                                      </button>
                                    )}
                                  </div>
                                  <div className="flex flex-wrap gap-2">
                                    {item.availableSerials.map(sn => {
                                      const sel = item.selectedSerialIds.includes(sn.id)
                                      return (
                                        <button key={sn.id} onClick={() => toggleSerial(idx, sn.id)}
                                          className={`px-2.5 py-1 rounded-lg text-xs font-mono font-medium border transition-all
                                            ${sel
                                              ? item.isDealerSerial
                                                ? 'bg-indigo-600 border-indigo-600 text-white shadow-sm'
                                                : 'bg-amber-600 border-amber-600 text-white shadow-sm'
                                              : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300 hover:border-indigo-400'
                                            }`}
                                        >
                                          {sn.serialNumber}
                                        </button>
                                      )
                                    })}
                                  </div>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>

     <div className="mt-4 flex items-center gap-4">
  <button onClick={addRow}
    className="flex items-center gap-1.5 text-sm text-indigo-600 dark:text-indigo-400 hover:text-indigo-800 transition-colors">
    <Plus size={15} /> {isDealerMode ? 'Add Product' : 'Add Item'}
  </button>
  {!isDealerMode && (
    <button onClick={addManualRow}
      className="flex items-center gap-1.5 text-sm text-violet-600 dark:text-violet-400 hover:text-violet-800 transition-colors">
      <Plus size={15} /> Add Manual Item
    </button>
  )}
</div>
    </>
  )}

  {/* ✅ Picker BAHAR — ternary ke baad, hamesha render hoga jab showProductPicker true ho */}
  {showProductPicker && (
    <AddProductPicker
      products={assignedProducts}
      alreadyAddedKeys={new Set(items.map(i => i.productId || i.productName))}
      onSelect={handleAddProductFromPicker}
      onClose={() => setShowProductPicker(false)}
    />
  )}
</div>

          {/* Notes + Summary */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5">
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-3">Notes</h2>
              <textarea value={notes} onChange={e => setNotes(e.target.value)}
                placeholder="Any notes for this invoice..." rows={4}
                className={`${inputCls} resize-none`} />
            </div>

            <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 flex flex-col gap-4">
              <h2 className="text-xs font-semibold text-gray-500 uppercase tracking-widest">Summary</h2>
              <div className="space-y-2 text-sm">
                <div className="flex justify-between text-gray-600 dark:text-gray-400">
                  <span>Subtotal</span><span>₹{fmt(subtotal)}</span>
                </div>
                {/* ✅ Sirf wahi items GST row show karenge jinka gstRate > 0 */}
                {!billOfSupply && items
                  .filter(it => (it.productId || it.productName) && it.gstRate > 0)
                  .map((it, i) => (
                    <div key={i} className="flex justify-between text-gray-500 dark:text-gray-500 text-xs pl-2">
                      <span className="truncate max-w-[160px]">GST {it.gstRate}% · {it.productName || 'Item'}</span>
                      <span>₹{fmt((it.sellingPrice * it.quantity * it.gstRate) / 100)}</span>
                    </div>
                  ))}
                {gstAmount > 0 && (
                  <div className="flex justify-between text-gray-600 dark:text-gray-400 font-medium">
                    <span>Total GST</span>
                    <span className="text-orange-600 dark:text-orange-400">₹{fmt(gstAmount)}</span>
                  </div>
                )}
                <div className="flex justify-between items-center text-gray-600 dark:text-gray-400">
                  <span>Discount</span>
                  <input type="number" min={0} step="0.01" value={discount}
                    onChange={e => setDiscount(Number(e.target.value))}
                    className="w-28 px-2 py-1 text-right border border-gray-200 dark:border-gray-700 rounded-lg
                      bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white
                      focus:outline-none focus:ring-2 focus:ring-indigo-500" />
                </div>
                <div className="border-t border-gray-100 dark:border-gray-800 pt-2 flex justify-between font-bold text-gray-900 dark:text-white text-base">
                  <span>Total</span><span>₹{fmt(total)}</span>
                </div>
              </div>

              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-widest mb-2">Paid Via</p>
                <div className="relative">
                  <select
                    value={paymentMode}
                    onChange={e => setPaymentMode(e.target.value)}
                    className="w-full appearance-none px-3 py-2.5 text-sm rounded-lg border border-gray-200
                      dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white
                      focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-colors cursor-pointer pr-8"
                  >
                    {paymentModes.map(mode => (
                      <option key={mode} value={mode}>{mode}</option>
                    ))}
                  </select>
                  <ChevronDown size={14} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
                </div>
              </div>
            </div>
          </div>

          {/* Submit */}
          <div className="flex justify-end gap-3 pb-6">
            <button onClick={() => router.back()}
              className="px-5 py-2.5 text-sm font-medium text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-900
                border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button onClick={handleSubmit} disabled={submitting}
              className="flex items-center gap-2 px-6 py-2.5 text-sm font-medium text-white
                bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors disabled:opacity-60">
              {submitting && <Loader2 size={15} className="animate-spin" />}
              {submitting ? 'Creating...' : status === 'DRAFT' ? 'Save Draft' : isDealerMode ? 'Create Dealer Invoice' : 'Create & View Invoice'}
            </button>
          </div>

        </div>
      </div>
    </div>
  )
}