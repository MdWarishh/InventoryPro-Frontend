export interface Dealer {
  id: string
  name: string
  phone?: string
  email?: string
  address?: string
  city?: string
  state?: string
  gstNumber?: string
  bankAccount?: string
  bankName?: string
  ifscCode?: string
  isActive: boolean
  notes?: string
  createdAt: string
  updatedAt: string
  _count?: {
    stockIns?: number
    stockOuts?: number
    invoices?: number
  }
  stockIns?: StockInEntry[]
  stockOuts?: StockOutEntry[]
  // ✅ Dealer card fields (from getAllDealers)
  stockIn?: number          // total units given (Stock In)
  totalSale?: number        // total units sold (Sale)
  stockValue?: number       // MRP-based stock value
  allTimeProfit?: number    // all-time profit, clamped 0
}

export interface Product {
  id: string
  name: string
  sku: string
  sellingPrice?: number
  purchasePrice?: number
   mrp?: number           
  hasSerialNumbers?: boolean
}

export interface Branch {
  id: string
  name: string
  code?: string
}

export interface ProductStock {
  id: string
  productId: string
  branchId: string
  currentStock: number
  product: Product
  branch: Branch
}

// ─── Serial Number ────────────────────────────────────────────────────────────

export interface SerialNumberRef {
  id: string
  serialNumber: string
}

export interface StockInEntry {
  id: string
  productId: string
  branchId: string
  quantity: number
  purchasePrice: number        // company purchase price
  dealerPurchasePrice: number  // ✅ NEW — purchase price to dealer
  mrp: number                  // ✅ NEW
  lowStockThreshold: number    // ✅ NEW
  dealerId?: string
  sourceNote?: string
  referenceNo?: string
  date: string
  createdAt: string
  product: Product
 branch: Branch | null   
  serialNumbers?: SerialNumberRef[]
   isHistorical?: boolean   
}

export interface StockOutEntry {
  id: string
  dealerId: string
  productId: string
  branchId: string
  quantity: number
  salePrice: number
  date: string
  notes?: string
  createdAt: string
  product: Product
  branch: Branch
  serialNumbers?: SerialNumberRef[]
  purchasePrice?: number   // "Purchase Price" — company se liya price (weighted avg)
  dealerPrice?: number     // "Dealer Price" — jo dealer ko becha (= salePrice)
  profit?: number          // (dealerPrice - purchasePrice) × qty, clamp 0
}

export interface StockSummaryItem {
  product: Product
  given: number
  sold: number
  balance?: number            // legacy field, agar backend abhi bhi bhejta ho
  currentStock: number        // ✅ NEW — "Total Stock" card / current stock with dealer
  totalStock: number          // ✅ NEW — product-wise "Total Stock"
  totalSoldQty: number        // ✅ NEW — product-wise "Total Sold"
  totalPending: number        // ✅ NEW — Stock Breakdown "Total Pending"
  percentSold: number         // ✅ NEW
  percentPending: number      // ✅ NEW
  soldInMonth: number
  salesReturn: number
  historicalIn?: number
  historicalOut?: number
  isHistoricalOnly?: boolean
  availableSerialNumbers?: SerialNumberRef[]
}

export interface DealerInvoice {
  id: string
  invoiceNumber: string
  dealerId: string
  items: InvoiceItem[]
  totalAmount: number
  date: string
  notes?: string
  createdAt: string
  dealer?: Pick<Dealer, 'id' | 'name' | 'phone' | 'email' | 'address' | 'city' | 'state' | 'gstNumber'>
}

export interface InvoiceItem {
  productId: string
  productName: string
  sku?: string
  quantity: number
  salePrice: number
  total: number
}

export interface Pagination {
  total: number
  page: number
  limit: number
  pages: number
}

// ─── Unbilled Stock types ──────────────────────────────────────────────────────

export interface UnbilledSerial {
  id: string
  serialNumber: string
}

export interface UnbilledStockProduct {
  productId: string
  productName: string
  sku: string
  sellingPrice: number
  gstRate: number
  hasSerialNumbers: boolean
  quantity: number
  serials: UnbilledSerial[]
}

export interface UnbilledStockRes {
  data: {
    dealer: Pick<Dealer, 'id' | 'name' | 'phone' | 'email' | 'address' | 'gstNumber'>
    products: UnbilledStockProduct[]
  }
}

// ─── Main invoices linked to dealer ────────────────────────────────────────────

export interface MainInvoiceStockOut {
  id: string
  quantity: number
  sellingPrice: number
  productName: string | null
  product: { name: string; sku?: string } | null
  serialNumbers: { id: string; serialNumber: string }[]
}

export interface MainInvoice {
  id: string
  invoiceNumber: string
  branchId: string
  dealerId: string
  customerName: string
  customerPhone?: string
  customerEmail?: string
  customerAddress?: string
  customerGST?: string
  subtotal: number
  gstAmount: number
  discount: number
  totalAmount: number
  notes?: string
  paymentMode?: string
  date: string
  createdAt: string
  status?: 'PAID' | 'DUE' | 'DRAFT'
  invoiceType?: 'TAX_INVOICE' | 'BILL_OF_SUPPLY'
  draftItems?: { items?: unknown[] } | null
  stockOuts: MainInvoiceStockOut[]
}

export interface MainInvoicesRes {
  data: {
    invoices: MainInvoice[]
    totalAmount: number
    pagination: Pagination
  }
}

// ─── Payloads ─────────────────────────────────────────────────────────────────

export interface CreateDealerPayload {
  name: string
  phone?: string
  email?: string
  address?: string
  city?: string
  state?: string
  gstNumber?: string
  bankAccount?: string
  bankName?: string
  ifscCode?: string
  notes?: string
  branchId?: string
}

export type UpdateDealerPayload = Partial<CreateDealerPayload>

export interface CreateDealerStockInPayload {
  productId: string
  branchId: string
  quantity: number
  costPrice: number             // company purchase price (auto-filled from stock-in, editable)
  dealerPurchasePrice: number   // ✅ NEW — purchase price to dealer
  mrp: number                   // ✅ NEW
  lowStockThreshold?: number    // ✅ NEW — default 10 on backend
  date?: string
  referenceNo?: string
  notes?: string
  serialNumberIds?: string[]
}

export interface UpdateDealerStockInPayload {
  productId?: string
  branchId?: string
  quantity: number
  costPrice: number
  dealerPurchasePrice?: number  // ✅ NEW
  mrp?: number                  // ✅ NEW
  lowStockThreshold?: number    // ✅ NEW
  referenceNo?: string
  notes?: string
  serialNumberIds?: string[]
  date?: string
}

export interface CreateInvoicePayload {
  items: { productId: string; quantity: number; salePrice: number }[]
  notes?: string
  date?: string
}

export interface DealerFilters {
  page?: number
  limit?: number
  search?: string
  branchId?: string
}

export interface HistoryFilters {
  page?: number
  limit?: number
  startDate?: string
  endDate?: string
  status?: 'PAID' | 'DUE' | 'DRAFT'
}

// ✅ UPDATED — matches getDealersOverviewStats response exactly
export interface DealersOverviewStats {
  totalWholesaleRevenue: number   // all-time sales price, all dealers
  totalSaleThisMonth: number      // this month's sales price (amount, NOT count)
  allProfit: number               // all-time profit, clamp 0
  productsInHand: number
  lowStockItems: number
  totalDueAmount?: number
  dueInvoiceCount?: number
}

export interface DealersOverviewStatsRes {
  data: DealersOverviewStats
}

// ─── Historical Stock ─────────────────────────────────────────────────────────

export type DealerHistoricalType = 'IN' | 'OUT'

export interface DealerHistoricalStock {
  id: string
  dealerId: string
  productId?: string | null
  productName: string
  serialNumbers: string[]
  type: DealerHistoricalType
  quantity: number
  purchasePrice: number          // purchase price to company
  dealerPurchasePrice: number    // ✅ NEW — purchase price to dealer
  salePrice: number              // legacy, not set from this form anymore
  lowStockThreshold: number      // ✅ NEW
  date: string
  notes?: string | null
  createdAt: string
  product?: Product | null
}

// ✅ UPDATED — "Add Past Stocks" form payload: no salePrice, added dealerPurchasePrice + lowStockThreshold
export interface AddHistoricalStockPayload {
  productId?: string
  productName: string
  type: 'IN'
  quantity: number
  purchasePrice: number          // purchase price to company
  dealerPurchasePrice: number    
  mrp: number
  lowStockThreshold?: number     // ✅ NEW
  serialNumbers: string[]
  date: string
  notes?: string
}

export interface HistoricalStockRes {
  data: {
    records: DealerHistoricalStock[]
    pagination: Pagination
  }
}

export interface CreateSalesReturnPayload {
  productId: string
  branchId: string
  quantity: number
  serialNumberIds?: string[]
  notes?: string
  date?: string
  productName?: string
}

export interface AssignedProductSerial {
  id: string
  serialNumber: string
  type: 'transferred' | 'dealer_historical' | 'manual'
  billed?: boolean
  historicalStockId?: string
}

export interface AssignedProduct {
  type: 'inventory' | 'historical_linked' | 'manual'
  productId: string | null
  productName: string
  sku: string | null
  sellingPrice: number
  gstRate: number
  mrp?: number      
  hasSerialNumbers: boolean
  quantity: number
  serials: AssignedProductSerial[]
}

export interface AssignedProductsRes {
  data: {
    dealer: Pick<Dealer, 'id' | 'name' | 'phone' | 'email' | 'address' | 'gstNumber'>
    products: AssignedProduct[]
  }
}

// ─── NEW: Dealer Detail Graph ──────────────────────────────────────────────────
// GET /dealers/:id/graph

export interface DealerGraphData {
  allTimePurchasePrice: number
  allTimeSalesPrice: number
  allTimeProfit: number
  stockValueMrp: number
  monthlySales: number[]   // [jan, feb, ... dec] — 12 entries, sales price per month, current year
}

export interface DealerGraphRes {
  data: DealerGraphData
}

// ─── NEW: Dealer Sales Stats (Sales section) ───────────────────────────────────
// GET /dealers/:id/sales-stats

export interface DealerSalesStats {
  totalRevenueThisMonth: number
  averageOrderValueThisMonth: number
  unitsSoldThisMonth: number
}

export interface DealerSalesStatsRes {
  data: DealerSalesStats
}

export interface UpdateHistoricalStockPayload {
  productName?: string
  serialNumbers?: string[]
  quantity?: number
  purchasePrice?: number
  dealerPurchasePrice?: number
  mrp?: number
  lowStockThreshold?: number
  date?: string
  notes?: string
}