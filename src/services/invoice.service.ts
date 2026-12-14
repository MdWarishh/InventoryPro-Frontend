import api from '@/lib/axios'
import type { CreateInvoicePayload, Invoice, InvoiceStatus, InvoiceType, PaginatedInvoices } from '@/types/invoices.types'
import { stockService } from '@/services/stock-transfer.service'

// Re-export for invoice page — sirf stock > 0 wale products
export const getProductsInStock = (params?: { search?: string; branchId?: string }) =>
  stockService.getProductsInStock(params)

// GET /api/invoices
export const getAllInvoices = async (params?: {
  page?: number
  limit?: number
  branchId?: string
  search?: string
  startDate?: string
  endDate?: string
  labelId?: string 
  dealerId?: string
  status?: InvoiceStatus
  invoiceType?: InvoiceType
}): Promise<PaginatedInvoices> => {
  const { data } = await api.get('/invoices', { params })
  return { invoices: data.data, pagination: data.pagination }
}

// GET /api/invoices/:id
export const getInvoiceById = async (id: string): Promise<Invoice> => {
  const { data } = await api.get(`/invoices/${id}`)
  return data.data
}

// POST /api/invoices
export const createInvoice = async (payload: CreateInvoicePayload): Promise<Invoice> => {
  const { data } = await api.post('/invoices', payload)
  return data.data
}

// POST /api/invoices/reset-counter
export const resetCounter = async (branchId: string): Promise<void> => {
  await api.post('/invoices/reset-counter', { branchId })
}

export const getNextInvoiceNumber = async (branchId: string): Promise<string> => {
  const { data } = await api.get('/invoices/next-number', { params: { branchId } })
  return data.data?.invoiceNumber ?? ''
}


// PUT /api/invoices/:id
export const updateInvoice = async (id: string, payload: CreateInvoicePayload): Promise<Invoice> => {
  const { data } = await api.put(`/invoices/${id}`, payload)
  return data.data
}

export const bulkAssignLabel = async (
  invoiceIds: string[],
  labelId: string | null
): Promise<{ message: string; count: number }> => {
  const { data } = await api.patch('/invoices/bulk-label', { invoiceIds, labelId })
  return data.data
}

// GET /api/invoices/export — .xlsx of the invoices matching the current filters.
// Branch scoping and cost visibility are enforced by the backend.
export const exportInvoicesExcel = async (params: {
  branchId?: string
  search?: string
  startDate?: string
  endDate?: string
  labelId?: string
  status?: InvoiceStatus
}): Promise<{ count: number; truncated: boolean }> => {
  const res = await api.get('/invoices/export', { params, responseType: 'blob' })
  const disposition = String(res.headers['content-disposition'] ?? '')
  const name = /filename="?([^"]+)"?/.exec(disposition)?.[1] ?? `invoices-${new Date().toISOString().slice(0, 10)}.xlsx`
  const url = URL.createObjectURL(res.data as Blob)
  const a = document.createElement('a')
  a.href = url
  a.download = name
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
  return {
    count: Number(res.headers['x-export-count'] ?? 0),
    truncated: String(res.headers['x-export-truncated']) === 'true',
  }
}

// PATCH /api/invoices/:id/status — mark paid / due, or finalise a draft
export const setInvoiceStatus = async (id: string, status: InvoiceStatus): Promise<Invoice> => {
  const { data } = await api.patch(`/invoices/${id}/status`, { status })
  return data.data
}

export const INVOICE_TYPE_LABEL: Record<InvoiceType, string> = {
  TAX_INVOICE: 'Tax Invoice',
  BILL_OF_SUPPLY: 'Bill of Supply',
}
export const INVOICE_STATUS_LABEL: Record<InvoiceStatus, string> = {
  PAID: 'Paid',
  DUE: 'Due',
  DRAFT: 'Draft',
}

// DELETE /api/invoices/:id
export const deleteInvoice = async (id: string): Promise<void> => {
  await api.delete(`/invoices/${id}`)
}