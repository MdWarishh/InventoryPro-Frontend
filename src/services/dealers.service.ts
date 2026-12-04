import apiClient from '@/lib/axios'
import type {
  Dealer, StockInEntry, StockOutEntry, StockSummaryItem,
  DealerInvoice, ProductStock, Branch, Pagination,
  CreateDealerPayload, UpdateDealerPayload,
  CreateDealerStockInPayload, UpdateDealerStockInPayload,
  CreateInvoicePayload, DealerFilters, HistoryFilters,
  UnbilledStockRes, MainInvoicesRes, DealersOverviewStatsRes,
  AddHistoricalStockPayload, DealerHistoricalStock, HistoricalStockRes,
  AssignedProductsRes, CreateSalesReturnPayload,
  DealerGraphRes, DealerSalesStatsRes,
  UpdateHistoricalStockPayload,
} from '@/types/dealers.types'

// ─── Query String Helper ──────────────────────────────────────────────────────

function qs(params: object) {
  const p = Object.entries(params as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== null && v !== '')
  return p.length ? '?' + new URLSearchParams(p.map(([k, v]) => [k, String(v)])).toString() : ''
}

// ─── RESPONSE TYPES ───────────────────────────────────────────────────────────

export interface DealersListRes {
  data: Dealer[]
  pagination: Pagination
}

// ✅ UPDATED — matches getDealerStockInHistory response (Purchase History tab)
export interface StockInHistoryRes {
  data: {
    history: StockInEntry[]
    totalStockValue: number      // renamed from totalAmount — MRP-based, all-time
    totalSaleThisMonth: number   // ✅ NEW — this month's sales amount
    unitsGivenThisMonth: number  // ✅ NEW
    totalQuantity: number
    totalTransactions: number
    pagination: Pagination
  }
}

// ✅ UPDATED — matches getDealerStockSummary response (Stock Summary section)
export interface StockSummaryRes {
  data: {
    summary: StockSummaryItem[]
    monthlySaleAmount: number    // ✅ NEW — "Monthly Sale"
    totalSaleThisYear: number    // ✅ NEW — "Total Sale" (subtext: This year)
    averageOrderValue: number    // ✅ NEW — "Average Order Value"
  }
}

export interface InvoicesListRes { data: { invoices: DealerInvoice[]; totalAmount: number; pagination: Pagination } }

// ✅ NEW — export report response is a raw file blob, handled separately in the service call

// ─── DEALERS ──────────────────────────────────────────────────────────────────

export const dealersService = {
  getAll: async (f: DealerFilters = {}) => {
    const { data } = await apiClient.get(`/dealers${qs(f)}`)
    return data as DealersListRes
  },

  getOverviewStats: async (branchId?: string) => {
    const { data } = await apiClient.get(`/dealers/overview-stats${qs({ branchId })}`)
    return data as DealersOverviewStatsRes
  },

  getById: async (id: string) => {
    const { data } = await apiClient.get(`/dealers/${id}`)
    return data as { data: Dealer }
  },

  create: async (d: CreateDealerPayload) => {
    const { data } = await apiClient.post('/dealers', d)
    return data as { data: Dealer; message: string }
  },

  update: async (id: string, d: UpdateDealerPayload) => {
    const { data } = await apiClient.put(`/dealers/${id}`, d)
    return data as { data: Dealer; message: string }
  },

  delete: async (id: string) => {
    const { data } = await apiClient.delete(`/dealers/${id}`, { timeout: 60000 })
    return data as { message: string; data?: { deactivated: boolean } }
  },

  createStockIn: async (id: string, d: CreateDealerStockInPayload) => {
    const { data } = await apiClient.post(`/dealers/${id}/stock-in`, d)
    return data as { data: StockInEntry; message: string }
  },

  getStockInHistory: async (id: string, f: HistoryFilters = {}) => {
    const { data } = await apiClient.get(`/dealers/${id}/stock-in${qs(f)}`)
    return data as StockInHistoryRes
  },

  getStockSummary: async (id: string) => {
    const { data } = await apiClient.get(`/dealers/${id}/stock-summary`)
    return data as StockSummaryRes
  },

  // ✅ UPDATED payload type — includes dealerPurchasePrice, mrp, lowStockThreshold
  updateStockIn: async (id: string, stockInId: string, d: UpdateDealerStockInPayload) => {
    const { data } = await apiClient.put(`/dealers/${id}/stock-in/${stockInId}`, d)
    return data as { data: StockInEntry; message: string }
  },

  deleteStockIn: async (id: string, stockInId: string) => {
    const { data } = await apiClient.delete(`/dealers/${id}/stock-in/${stockInId}`)
    return data as { message: string }
  },

  getDealerSerials: async (id: string, productId?: string, branchId?: string, productName?: string) => {
    const { data } = await apiClient.get(`/dealers/${id}/serials${qs({ productId, branchId, productName })}`)
    return data as {
      data: {
        id: string
        serialNumber: string
        status: string
        dealerBillingStatus: string | null
        historicalStockId?: string | null
        isManual?: boolean
      }[]
    }
  },

  createInvoice: async (id: string, d: CreateInvoicePayload) => {
    const { data } = await apiClient.post(`/dealers/${id}/invoices`, d)
    return data as { data: DealerInvoice; message: string }
  },

  getInvoices: async (id: string, f: HistoryFilters = {}) => {
    const { data } = await apiClient.get(`/dealers/${id}/invoices${qs(f)}`)
    return data as InvoicesListRes
  },

  getInvoiceById: async (id: string, invId: string) => {
    const { data } = await apiClient.get(`/dealers/${id}/invoices/${invId}`)
    return data as { data: DealerInvoice }
  },

  createSalesReturn: async (id: string, d: CreateSalesReturnPayload) => {
    const { data } = await apiClient.post(`/dealers/${id}/stock-return`, d)
    return data as { data: { id: string }; message: string }
  },

  getUnbilledStock: async (id: string) => {
    const { data } = await apiClient.get(`/dealers/${id}/unbilled-stock`)
    return data as UnbilledStockRes
  },

  getAssignedProducts: async (dealerId: string) => {
    const { data } = await apiClient.get(`/dealers/${dealerId}/assigned-products`)
    return data as AssignedProductsRes
  },

  // ✅ getMainInvoices already supports startDate/endDate via HistoryFilters — invoice date filter works as-is
  getMainInvoices: async (id: string, f: HistoryFilters = {}) => {
    const { data } = await apiClient.get(`/dealers/${id}/main-invoices${qs(f)}`)
    return data as MainInvoicesRes
  },

  addHistoricalStock: async (id: string, d: AddHistoricalStockPayload) => {
    const { data } = await apiClient.post(`/dealers/${id}/historical-stock`, d)
    return data as { data: DealerHistoricalStock; message: string }
  },

  getHistoricalStock: async (id: string, params: { type?: 'IN' | 'OUT'; page?: number; limit?: number } = {}) => {
    const { data } = await apiClient.get(`/dealers/${id}/historical-stock${qs(params)}`)
    return data as HistoricalStockRes
  },

  updateHistoricalStock: async (id: string, recordId: string, d: UpdateHistoricalStockPayload) => {
  const { data } = await apiClient.put(`/dealers/${id}/historical-stock/${recordId}`, d)
  return data as { data: DealerHistoricalStock; message: string }
},

  deleteHistoricalStock: async (id: string, recordId: string) => {
    const { data } = await apiClient.delete(`/dealers/${id}/historical-stock/${recordId}`)
    return data as { message: string }
  },

  // ✅ NEW — Dealer Detail page graph (Dealers Summary / Stock Value MRP / Sales Price / Profit)
  getDealerGraph: async (id: string) => {
    const { data } = await apiClient.get(`/dealers/${id}/graph`)
    return data as DealerGraphRes
  },

  // ✅ NEW — Sales section stats (Total Revenue, AOV, Units Sold — this month)
  getSalesStats: async (id: string) => {
    const { data } = await apiClient.get(`/dealers/${id}/sales-stats`)
    return data as DealerSalesStatsRes
  },

  // ✅ NEW — Export monthly stock report as Excel (Stock Summary section)
  // Returns a blob — caller must handle download (create object URL + trigger <a> click)
  exportStockReport: async (id: string, startDate?: string, endDate?: string) => {
    const response = await apiClient.get(`/dealers/${id}/export-report${qs({ startDate, endDate })}`, {
      responseType: 'blob',
    })
    return response.data as Blob
  },
}

// ─── PRODUCTS & BRANCHES (dropdowns ke liye) ─────────────────────────────────

export const productsService = {
  getAll: async (params?: { branchId?: string; search?: string }) => {
    const q = params
      ? '?' + new URLSearchParams(
          Object.entries(params)
            .filter(([, v]) => v !== undefined && v !== '')
            .map(([k, v]) => [k, String(v)])
        ).toString()
      : ''
    const { data } = await apiClient.get(`/stock/products-in-stock${q}`)
    return data as {
      data: {
        id: string
        name: string
        sku: string
        purchasePrice?: number
        sellingPrice: number
        mrp?: number                
        hasSerialNumbers?: boolean
        currentStock: number
      }[]
    }
  },

  getStock: async (productId: string, branchId?: string) => {
    const q = branchId ? `?branchId=${branchId}` : ''
    const { data } = await apiClient.get(`/products/${productId}/stock${q}`)
    return data as { data: ProductStock[] }
  },
}

export const branchesService = {
  getAll: async () => {
    const { data } = await apiClient.get('/branches?isActive=true')
    return data as { data: Branch[] }
  },
}