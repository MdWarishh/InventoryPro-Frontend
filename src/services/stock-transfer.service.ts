import api from '@/lib/axios'
import type {
  CurrentStock,
  CurrentStockFilters,
  StockHistoryFilters,
  StockHistoryResponse,
  StockHistoryType,
  StockInPayload,
  StockInRecord,
  StockOutPayload,
  StockOutRecord,
  TransferStockPayload,
  UpdateStockInPayload,
  UpdateStockOutPayload,
} from '@/types/stock-transfer.types'

// ── Inline type (stock > 0 wale products) ────────────────────────────────────
export interface ProductInStock {
  id: string
  name: string
  sku: string
  brand?: string
  sellingPrice: number
   mrp?: number  
  purchasePrice?: number
  hasSerialNumbers: boolean
  currentStock: number
  branchId: string
  gstRate?: number
  category?: { id: string; name: string; color?: string }
}

export interface PriceHistoryEntry {
  id: string
  productId: string
  purchasePrice: number
  mrp?: number | null
  effectiveFrom: string
  source: 'STOCK_IN' | 'MANUAL_EDIT' | 'STOCK_IN_EDIT' | string
  note?: string | null
  createdAt: string
}

export const stockService = {
  stockIn: async (payload: StockInPayload): Promise<StockInRecord> => {
    const { data } = await api.post('/stock/in', payload)
    return data.data as StockInRecord
  },

  updateStockIn: async (id: string, payload: UpdateStockInPayload): Promise<StockInRecord> => {
    const { data } = await api.put(`/stock/in/${id}`, payload)
    return data.data as StockInRecord
  },

  deleteStockIn: async (id: string): Promise<void> => {
    await api.delete(`/stock/in/${id}`)
  },

  removeUnsoldFromStockIn: async (id: string) =>
  api.patch(`/stock/in/${id}/remove-unsold`, {}).then(res => res.data.data),

  stockOut: async (payload: StockOutPayload): Promise<StockOutRecord> => {
    const { data } = await api.post('/stock/out', payload)
    return data.data as StockOutRecord
  },

  updateStockOut: async (id: string, payload: UpdateStockOutPayload): Promise<StockOutRecord> => {
    const { data } = await api.put(`/stock/out/${id}`, payload)
    return data.data as StockOutRecord
  },

  deleteStockOut: async (id: string): Promise<void> => {
    await api.delete(`/stock/out/${id}`)
  },

  getCurrentStock: async (params?: CurrentStockFilters): Promise<CurrentStock[]> => {
    const { data } = await api.get('/stock/current', { params })
    return Array.isArray(data.data) ? data.data : []
  },

  getHistory: async (
    type: StockHistoryType,
    params?: StockHistoryFilters
  ): Promise<StockHistoryResponse> => {
    const { data } = await api.get(`/stock/history/${type}`, { params })
    return {
      items: Array.isArray(data.data) ? data.data : [],
      pagination: data.pagination ?? { total: 0, page: 1, limit: 20, pages: 0 },
    }
  },

  // ── Purchase price versioning (admins) ────────────────────────────────────
  setPurchasePrice: async (payload: {
    productId: string; purchasePrice: number; mrp?: number; effectiveFrom: string; note?: string; branchId?: string
  }) => {
    const { data } = await api.post('/stock/price-history', payload)
    return data.data as { product: { id: string; name: string; purchasePrice: number; mrp: number }; history: PriceHistoryEntry[] }
  },

  getPriceHistory: async (productId: string) => {
    const { data } = await api.get(`/stock/price-history/${productId}`)
    return data.data as { product: { id: string; name: string; purchasePrice: number; mrp: number }; history: PriceHistoryEntry[] }
  },

  transferStock: async (payload: TransferStockPayload): Promise<void> => {
    await api.post('/stock/transfer', payload)
  },

  // ── Sirf wahi products jinका stock > 0 hai (invoice/dealer dropdown ke liye) ──
  getProductsInStock: async (params?: {
    branchId?: string
    categoryId?: string
    search?: string
  }): Promise<ProductInStock[]> => {
    const { data } = await api.get('/stock/products-in-stock', { params })
    return Array.isArray(data.data) ? data.data : []
  },
}