import apiClient from '@/lib/axios'
import type {
  Lead, LeadDetail, LeadActivity, LeadPayload, LeadFilters, LeadBoardColumn,
  LeadStats, LeadStage, ImportRow, ImportResult, StageDef, StageType,
} from '@/types/leads.types'

function qs(params: object) {
  const p = Object.entries(params as Record<string, unknown>).filter(
    ([, v]) => v !== undefined && v !== null && v !== ''
  )
  return p.length ? '?' + new URLSearchParams(p.map(([k, v]) => [k, String(v)])).toString() : ''
}

export const leadsService = {
  list: async (f: LeadFilters = {}) => {
    const { data } = await apiClient.get(`/leads${qs(f)}`, f.all ? { timeout: 60000 } : undefined)
    return data.data as { leads: Lead[]; pagination: { total: number; page: number; limit: number; pages: number } }
  },
  board: async (f: LeadFilters = {}) => {
    const { data } = await apiClient.get(`/leads/board${qs({ ...f, stage: undefined, page: undefined, limit: undefined })}`)
    return data.data as { stages: StageDef[]; columns: LeadBoardColumn[] }
  },
  stats: async (branchId?: string | null) => {
    const { data } = await apiClient.get(`/leads/stats${qs({ branchId })}`)
    return data.data as LeadStats
  },
  assignees: async (branchId?: string | null) => {
    const { data } = await apiClient.get(`/leads/assignees${qs({ branchId })}`)
    return data.data as { id: string; name: string; role: string }[]
  },
  get: async (id: string) => {
    const { data } = await apiClient.get(`/leads/${id}`)
    return data.data as LeadDetail
  },
  create: async (payload: LeadPayload) => {
    const { data } = await apiClient.post('/leads', payload)
    return data.data as Lead
  },
  update: async (id: string, payload: LeadPayload) => {
    const { data } = await apiClient.put(`/leads/${id}`, payload)
    return data.data as Lead
  },
  move: async (id: string, body: { stage: LeadStage; beforeId?: string; afterId?: string; lostReason?: string }) => {
    const { data } = await apiClient.patch(`/leads/${id}/move`, body)
    return data.data as Lead
  },
  addNote: async (id: string, body: { message: string; type?: string; followUpDate?: string }) => {
    const { data } = await apiClient.post(`/leads/${id}/notes`, body)
    return data.data as LeadActivity
  },
  remove: async (id: string) => {
    await apiClient.delete(`/leads/${id}`)
  },
  importRows: async (rows: ImportRow[], opts: { dryRun?: boolean; branchId?: string | null } = {}) => {
    const { data } = await apiClient.post('/leads/import',
      { rows, dryRun: !!opts.dryRun, ...(opts.branchId ? { branchId: opts.branchId } : {}) },
      { timeout: 180000 })
    return data.data as ImportResult
  },

  // ── pipeline stages ──
  stages: async () => {
    const { data } = await apiClient.get('/leads/stages')
    return data.data as StageDef[]
  },
  createStage: async (body: { name: string; color?: string; type?: StageType }) => {
    const { data } = await apiClient.post('/leads/stages', body)
    return data.data as StageDef
  },
  updateStage: async (id: string, body: { name?: string; color?: string; type?: StageType }) => {
    const { data } = await apiClient.put(`/leads/stages/${id}`, body)
    return data.data as StageDef
  },
  reorderStages: async (ids: string[]) => {
    const { data } = await apiClient.put('/leads/stages/reorder', { ids })
    return data.data as StageDef[]
  },
  deleteStage: async (id: string, moveTo?: string) => {
    const { data } = await apiClient.delete(`/leads/stages/${id}`, { data: moveTo ? { moveTo } : {} })
    return data.data as { moved: number; movedTo: string | null }
  },
}

export const apiError = (e: unknown, fallback = 'Something went wrong') =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback
