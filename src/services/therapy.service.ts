import apiClient from '@/lib/axios'
import type {
  TherapyType, Therapist, Child, Schedule, Session, TodayData, Preview, ChildProfile, TherapistProfile, Overview,
  Renewals, TherapyPackage, Payment, WhatsAppMessage, TherapySettings, PayrollDashboard, TherapistSalary, StaffSalary,
  StaffMember, Goal, ProgressNote, PayTerm, ImportAnalysis, ImportResult,
} from '@/types/therapy.types'

function qs(params: object = {}) {
  const p = Object.entries(params as Record<string, unknown>).filter(([, v]) => v !== undefined && v !== null && v !== '')
  return p.length ? '?' + new URLSearchParams(p.map(([k, v]) => [k, String(v)])).toString() : ''
}
const get = async <T,>(url: string, params?: object) => (await apiClient.get(url + qs(params), { timeout: 60000 })).data.data as T
const post = async <T,>(url: string, body?: object) => (await apiClient.post(url, body ?? {}, { timeout: 60000 })).data.data as T
const put = async <T,>(url: string, body?: object) => (await apiClient.put(url, body ?? {})).data.data as T
const del = async <T,>(url: string, body?: object) => (await apiClient.delete(url, { data: body ?? {} })).data.data as T

export const apiError = (e: unknown, fallback = 'Something went wrong') =>
  (e as { response?: { data?: { message?: string } } })?.response?.data?.message || fallback

export const therapyApi = {
  settings: () => get<TherapySettings>('/therapy/settings'),
  saveSettings: (b: Partial<TherapySettings>) => put<TherapySettings>('/therapy/settings', b),
  importAnalyse: (b: object) => post<ImportAnalysis>('/therapy/import/analyse', b),
  importCommit: (b: object) => post<ImportResult>('/therapy/import/commit', b),

  types: (all = false) => get<TherapyType[]>('/therapy/therapy-types', all ? { all: 1 } : {}),
  createType: (b: object) => post<TherapyType>('/therapy/therapy-types', b),
  updateType: (id: string, b: object) => put<TherapyType>(`/therapy/therapy-types/${id}`, b),

  therapists: (p: { branchId?: string | null; status?: string } = {}) => get<Therapist[]>('/therapy/therapists', p),
  therapistList: (p: { branchId?: string | null; month?: string } = {}) => get<Therapist[]>('/therapy/therapist-list', p),
  therapist: (id: string) => get<Therapist>(`/therapy/therapists/${id}`),
  createTherapist: (b: object) => post<Therapist>('/therapy/therapists', b),
  updateTherapist: (id: string, b: object) => put<Therapist>(`/therapy/therapists/${id}`, b),
  removeAlias: (id: string, aliasId: string) => del(`/therapy/therapists/${id}/aliases/${aliasId}`),
  addPayTerm: (id: string, b: object) => post<PayTerm>(`/therapy/therapists/${id}/pay-terms`, b),
  therapistProfile: (id: string, month: string) => get<TherapistProfile>(`/therapy/therapists/${id}/profile`, { month }),

  children: (p: { search?: string; status?: string; branchId?: string | null; page?: number; limit?: number } = {}) =>
    get<{ items: Child[]; total: number; page: number; pages: number }>('/therapy/children', p),
  similarChildren: (name: string, branchId?: string | null) => get<Child[]>('/therapy/children/similar', { name, branchId }),
  createChild: (b: object) => post<Child>('/therapy/children', b),
  updateChild: (id: string, b: object) => put<Child>(`/therapy/children/${id}`, b),
  childProfile: (id: string, month?: string) => get<ChildProfile>(`/therapy/children/${id}/profile`, { month }),
  schedule: (childId: string) => get<Schedule[]>(`/therapy/children/${childId}/schedule`),
  addSchedule: (childId: string, b: object) => post<Schedule>(`/therapy/children/${childId}/schedule`, b),
  updateSchedule: (id: string, b: object) => put<Schedule>(`/therapy/schedule/${id}`, b),
  deleteSchedule: (id: string) => del(`/therapy/schedule/${id}`),
  rates: (childId: string) => get<{ id: string; therapyTypeId: string; therapistId: string | null; feePerSessionPaise: number; effectiveFrom: string; note: string | null }[]>(`/therapy/children/${childId}/rates`),
  addRate: (childId: string, b: object) => post(`/therapy/children/${childId}/rates`, b),
  addGoal: (childId: string, b: object) => post<Goal>(`/therapy/children/${childId}/goals`, b),
  updateGoal: (id: string, b: object) => put<Goal>(`/therapy/goals/${id}`, b),
  deleteGoal: (id: string) => del(`/therapy/goals/${id}`),
  addNote: (childId: string, b: object) => post<ProgressNote>(`/therapy/children/${childId}/notes`, b),
  deleteNote: (id: string) => del(`/therapy/notes/${id}`),

  today: (date: string, branchId?: string | null) => get<TodayData>('/therapy/today', { date, branchId }),
  sessions: (p: object) => get<Session[]>('/therapy/sessions', p),
  preview: (b: object) => post<Preview>('/therapy/sessions/preview', b),
  createSession: (b: object) => post<{ session: Session }>('/therapy/sessions', b),
  updateSession: (id: string, b: object) => put<{ session: Session }>(`/therapy/sessions/${id}`, b),
  deleteSession: (id: string, reason?: string) => del(`/therapy/sessions/${id}`, { reason }),
  undoSession: (id: string) => post(`/therapy/sessions/${id}/undo`),
  markGroup: (b: object) => post<Session[]>('/therapy/sessions/group', b),

  overview: (p: { month: string; period: string; branchId?: string | null }) => get<Overview>('/therapy/overview', p),

  renewals: (p: { filter?: string; branchId?: string | null }) => get<Renewals>('/therapy/renewals', p),
  renewalsBadge: () => get<{ count: number }>('/therapy/renewals/badge'),
  createPackage: (b: object) => post<TherapyPackage>('/therapy/packages', b),
  renewPackage: (id: string, b: object) => post<TherapyPackage>(`/therapy/packages/${id}/renew`, b),
  updatePackage: (id: string, b: object) => put<TherapyPackage>(`/therapy/packages/${id}`, b),
  cancelPackage: (id: string, reason: string) => post<TherapyPackage>(`/therapy/packages/${id}/cancel`, { reason }),
  payments: (p: object) => get<Payment[]>('/therapy/payments', p),
  recordPayment: (b: object) => post<Payment>('/therapy/payments', b),
  deletePayment: (id: string, reason: string) => del(`/therapy/payments/${id}`, { reason }),
  whatsapp: (p: { packageId?: string; childId?: string; template?: string; therapyTypeId?: string }) => get<WhatsAppMessage>('/therapy/whatsapp', p),
  logReminder: (b: object) => post<{ link: string }>('/therapy/reminders', b),

  payroll: (month: string, branchId?: string | null) => get<PayrollDashboard>('/therapy/payroll', { month, branchId }),
  therapistSalary: (id: string, month: string) => get<TherapistSalary>(`/therapy/payroll/therapists/${id}`, { month }),
  staffSalary: (month: string, branchId?: string | null) => get<StaffSalary>('/therapy/payroll/staff', { month, branchId }),
  staffList: (p: object = {}) => get<StaffMember[]>('/therapy/payroll/staff-list', p),
  createStaff: (b: object) => post('/therapy/payroll/staff', b),
  updateStaff: (id: string, b: object) => put(`/therapy/payroll/staff/${id}`, b),
  changeSalary: (id: string, b: object) => post(`/therapy/payroll/staff/${id}/salary`, b),
  addAdvance: (id: string, b: object) => post(`/therapy/payroll/staff/${id}/advances`, b),
  deleteAdvance: (id: string, reason?: string) => del(`/therapy/payroll/advances/${id}`, { reason }),
  attendance: (month: string, branchId?: string | null) => get<{ month: string; staff: { id: string; name: string; role: string; branch: { name: string }; days: Record<string, string> }[] }>('/therapy/payroll/attendance', { month, branchId }),
  setAttendance: (b: object) => put('/therapy/payroll/attendance', b),
  setExtra: (b: object) => put('/therapy/payroll/extras', b),
  addAdjustment: (b: object) => post('/therapy/payroll/adjustments', b),
  markPaid: (b: object) => post('/therapy/payroll/mark-paid', b),
  sendToExpenses: (month: string) => post('/therapy/payroll/send', { month }),
  undoSend: (month: string, reason: string) => post('/therapy/payroll/undo-send', { month, reason }),
}
