import apiClient from '@/lib/axios'
import type {
  DeliveryChallan, ChallanPayload, ChallanFilters, ChallanSummary, ChallanParty,
  ChallanProduct, ChallanSerial, ChallanStatus,
} from '@/types/deliveryChallan.types'

function qs(params: object) {
  const p = Object.entries(params as Record<string, unknown>).filter(
    ([, v]) => v !== undefined && v !== null && v !== ''
  )
  return p.length ? '?' + new URLSearchParams(p.map(([k, v]) => [k, String(v)])).toString() : ''
}

export const deliveryChallanService = {
  list: async (f: ChallanFilters = {}) => {
    const { data } = await apiClient.get(`/delivery-challans${qs(f)}`, f.all ? { timeout: 60000 } : undefined)
    return data.data as {
      challans: DeliveryChallan[]
      summary: ChallanSummary
      pagination: { total: number; page: number; limit: number; totalPages: number }
    }
  },
  get: async (id: string) => {
    const { data } = await apiClient.get(`/delivery-challans/${id}`)
    return data.data as DeliveryChallan
  },
  nextNumber: async () => {
    const { data } = await apiClient.get('/delivery-challans/next-number')
    return (data.data as { challanNumber: string }).challanNumber
  },
  parties: async (branchId?: string | null) => {
    const { data } = await apiClient.get(`/delivery-challans/parties${qs({ branchId })}`)
    return data.data as ChallanParty[]
  },
  products: async (search: string, branchId?: string | null) => {
    const { data } = await apiClient.get(`/delivery-challans/products${qs({ search, branchId })}`)
    return data.data as ChallanProduct[]
  },
  serials: async (productId: string, branchId?: string | null) => {
    const { data } = await apiClient.get(`/delivery-challans/serials${qs({ productId, branchId })}`)
    return data.data as ChallanSerial[]
  },
  create: async (payload: ChallanPayload) => {
    const { data } = await apiClient.post('/delivery-challans', payload)
    return data.data as DeliveryChallan
  },
  update: async (id: string, payload: ChallanPayload) => {
    const { data } = await apiClient.put(`/delivery-challans/${id}`, payload)
    return data.data as DeliveryChallan
  },
  setStatus: async (id: string, status: ChallanStatus) => {
    const { data } = await apiClient.patch(`/delivery-challans/${id}/status`, { status })
    return data.data as DeliveryChallan
  },
  remove: async (id: string) => {
    await apiClient.delete(`/delivery-challans/${id}`)
  },
}

export const apiError = (e: unknown, fallback = 'Something went wrong') =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
