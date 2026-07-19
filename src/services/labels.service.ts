import api from '@/lib/axios'
import type { Label } from '@/types/invoices.types'

export const getAllLabels = async (branchId?: string): Promise<Label[]> => {
  const { data } = await api.get('/labels', { params: branchId ? { branchId } : {} })
  return data.data
}

export const createLabel = async (payload: {
  name: string
  color?: string
  branchId?: string
}): Promise<Label> => {
  const { data } = await api.post('/labels', payload)
  return data.data
}

export const updateLabel = async (
  id: string,
  payload: Partial<{ name: string; color: string; isActive: boolean }>
): Promise<Label> => {
  const { data } = await api.put(`/labels/${id}`, payload)
  return data.data
}

export const deleteLabel = async (id: string): Promise<void> => {
  await api.delete(`/labels/${id}`)
}