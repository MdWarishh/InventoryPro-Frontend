// ─── Shared lookup types ──────────────────────────────────────────────────────
export interface Branch {
  id: string
  name: string
}

export interface Product {
  id: string
  name: string
  sku: string
  brand?: string
  hasSerialNumbers: boolean
  minStockAlert: number
  category?: { id: string; name: string; color: string }
}

export interface Dealer {
  id: string
  name: string
}

export interface SerialNumber {
  id: string
  serialNumber: string
  status: 'AVAILABLE' | 'SOLD' | 'DAMAGED' | 'TRANSFERRED' | 'DEALER_HISTORICAL'   // ✅ updated
  branchId: string
  productId: string
}

// ─── Pagination ───────────────────────────────────────────────────────────────
export interface Pagination {
  total: number
  page: number
  limit: number
  pages: number
}

// ─── Current Stock ────────────────────────────────────────────────────────────
export interface CurrentStock {
  id: string
  productId: string
  branchId: string
  currentStock: number
  product: Product
  branch: Branch
}

// ─── Stock In ─────────────────────────────────────────────────────────────────
export interface StockInPayload {
  productId: string
  branchId: string
  quantity: number
  purchasePrice: number
    mrp?: number        
  dealerId?: string
  sourceNote?: string
  referenceNo?: string
  date?: string
  serialNumbers?: string[]
}

export interface UpdateStockInPayload {
  quantity: number
  purchasePrice: number
    mrp?: number        
  dealerId?: string
  sourceNote?: string
  referenceNo?: string
  date?: string
  serialNumbers?: string[]
}



// ─── Stock In ─────────────────────────────────────────────────────────────────
export interface StockInRecord {
  id: string
  productId: string
  branchId: string
  quantity: number
  purchasePrice: number
  date: string
  referenceNo?: string
  sourceNote?: string
  product?: { id: string; name: string; sku: string; brand?: string; hasSerialNumbers: boolean }
  mrp?: number
  branch?: { id: string; name: string }
  dealer?: { id: string; name: string }
  serialNumbers?: SerialNumber[]
  /** Serials bought on this record that were later given to a dealer / returned (view only). */
  movedSerialNumbers?: SerialNumber[]
}

// ─── Stock Out ────────────────────────────────────────────────────────────────
export interface StockOutRecord {
  id: string
  productId: string
  branchId: string
  quantity: number
  sellingPrice: number
  date: string
  customerName?: string
  customerPhone?: string
  notes?: string
  productName?: string          // ✅ ADD — manual/dealer free-text items ke liye
  mrp?: number                  // ✅ ADD
  product?: { id: string; name: string; sku: string; brand?: string }
  branch?: { id: string; name: string }
  invoice?: {
    id: string
    invoiceNumber: string
    dealer?: { id: string; name: string; phone?: string }   // ✅ ADD — backend fix se ab yahan aayega
  }
  dealer?: { id: string; name: string; phone?: string } | null   // ✅ ADD — flattened, backend se seedha
  dealerName?: string | null                                      // ✅ ADD — flattened, backend se seedha
  displayProductName?: string                                     // ✅ ADD — backend se computed
  serialNumbers?: SerialNumber[]
}

// ─── Stock Out ────────────────────────────────────────────────────────────────
export interface StockOutPayload {
  productId: string
  branchId: string
  quantity: number
  sellingPrice: number
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  customerAddress?: string
  serialNumberIds?: string[]
  invoiceId?: string
  notes?: string
  date?: string
}

export interface UpdateStockOutPayload {
  quantity: number
  sellingPrice: number
  customerName?: string
  customerPhone?: string
  customerEmail?: string
  customerAddress?: string
  serialNumberIds?: string[]
  invoiceId?: string
  notes?: string
  date?: string
}

// ─── Transfer ─────────────────────────────────────────────────────────────────
export interface TransferStockPayload {
  fromBranchId: string
  toBranchId: string
  notes?: string
  items: { productId: string; quantity: number }[]
}

// ─── History ──────────────────────────────────────────────────────────────────
export type StockHistoryType = 'in' | 'out'

export interface StockHistoryFilters {
  page?: number
  limit?: number
  branchId?: string
  productId?: string
  startDate?: string
  endDate?: string
  search?: string   // serial number or model (product name / SKU)
}

export interface StockHistoryResponse {
  items: (StockInRecord | StockOutRecord)[]
  pagination: Pagination
}

export interface CurrentStockFilters {
  branchId?: string
  categoryId?: string
  lowStock?: string
}