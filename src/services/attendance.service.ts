import apiClient from '@/lib/axios'
import type { ApiSuccess } from '@/types/auth.types'
import type {
  Shift,
  Attendance,
  AttendanceSettings,
  TodayStatusResponse,
  AllAttendanceResponse,
  UserMonthlyAttendanceResponse,
  UpdateAttendanceSettingsPayload,
  GetAllAttendanceParams,
  GetUserAttendanceParams,
  EditAttendancePayload,
  MarkLeavePayload,
  CreateShiftPayload,
  UpdateShiftPayload,
  MonthlyReportResponse,
  GetMonthlyReportParams,
} from '@/types/attendance.types'

export const attendanceService = {
  // ── User actions ────────────────────────────────────────────────────────────

  getTodayStatus: async (): Promise<TodayStatusResponse> => {
    const { data } = await apiClient.get<ApiSuccess<TodayStatusResponse>>('/attendance/today')
    return data.data
  },

  checkIn: async (): Promise<Attendance> => {
    const { data } = await apiClient.post<ApiSuccess<Attendance>>('/attendance/check-in')
    return data.data
  },

  checkOut: async (): Promise<Attendance> => {
    const { data } = await apiClient.post<ApiSuccess<Attendance>>('/attendance/check-out')
    return data.data
  },

  markLeave: async (payload: MarkLeavePayload): Promise<Attendance> => {
    const { data } = await apiClient.post<ApiSuccess<Attendance>>('/attendance/leave', payload)
    return data.data
  },

  // ── Admin actions ────────────────────────────────────────────────────────────

  getAll: async (params?: GetAllAttendanceParams): Promise<AllAttendanceResponse> => {
    const { data } = await apiClient.get<ApiSuccess<AllAttendanceResponse>>('/attendance', { params })
    return data.data
  },

  getUserAttendance: async (
    userId: string,
    params?: GetUserAttendanceParams,
  ): Promise<UserMonthlyAttendanceResponse> => {
    const { data } = await apiClient.get<ApiSuccess<UserMonthlyAttendanceResponse>>(
      `/attendance/user/${userId}`,
      { params },
    )
    return data.data
  },

  getSettings: async (): Promise<AttendanceSettings | null> => {
    const { data } = await apiClient.get<ApiSuccess<AttendanceSettings | null>>('/attendance/settings')
    return data.data
  },

  updateSettings: async (payload: UpdateAttendanceSettingsPayload): Promise<AttendanceSettings> => {
    const { data } = await apiClient.put<ApiSuccess<AttendanceSettings>>('/attendance/settings', payload)
    return data.data
  },

  triggerAutoAbsent: async (): Promise<{ marked: number }> => {
    const { data } = await apiClient.post<ApiSuccess<{ marked: number }>>('/attendance/auto-absent')
    return data.data
  },

  editAttendance: async (attendanceId: string, payload: EditAttendancePayload): Promise<Attendance> => {
    const { data } = await apiClient.patch<ApiSuccess<Attendance>>(
      `/attendance/${attendanceId}`,
      payload,
    )
    return data.data
  },

  // ── NEW: Shift management (admin) ────────────────────────────────────────────

  getShifts: async (branchId?: string): Promise<Shift[]> => {
    const { data } = await apiClient.get<ApiSuccess<Shift[]>>('/attendance/shifts', {
      params: branchId ? { branchId } : undefined,
    })
    return data.data
  },

  createShift: async (payload: CreateShiftPayload): Promise<Shift> => {
    const { data } = await apiClient.post<ApiSuccess<Shift>>('/attendance/shifts', payload)
    return data.data
  },

  updateShift: async (shiftId: string, payload: UpdateShiftPayload): Promise<Shift> => {
    const { data } = await apiClient.put<ApiSuccess<Shift>>(`/attendance/shifts/${shiftId}`, payload)
    return data.data
  },

  deleteShift: async (shiftId: string): Promise<Shift> => {
    const { data } = await apiClient.delete<ApiSuccess<Shift>>(`/attendance/shifts/${shiftId}`)
    return data.data
  },

  assignShift: async (userId: string, shiftId: string | null): Promise<void> => {
    await apiClient.patch(`/attendance/user/${userId}/shift`, { shiftId })
  },

  // ── NEW: Monthly report + CSV export ─────────────────────────────────────────

  getMonthlyReport: async (params: GetMonthlyReportParams): Promise<MonthlyReportResponse> => {
    const { data } = await apiClient.get<ApiSuccess<MonthlyReportResponse>>(
      '/attendance/report/monthly',
      { params },
    )
    return data.data
  },

  exportMonthlyReport: async (params: GetMonthlyReportParams): Promise<void> => {
    const response = await apiClient.get('/attendance/report/monthly/export', {
      params,
      responseType: 'blob',
    })
    const url = window.URL.createObjectURL(new Blob([response.data]))
    const link = document.createElement('a')
    link.href = url
    link.setAttribute('download', `attendance-report-${params.year}-${params.month}.csv`)
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.URL.revokeObjectURL(url)
  },
}