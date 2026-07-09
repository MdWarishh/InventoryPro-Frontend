// ─── Enums ────────────────────────────────────────────────────────────────────

export type AttendanceStatus = 'PRESENT' | 'HALF_DAY' | 'ABSENT' | 'LEAVE'

// ─── Shift ────────────────────────────────────────────────────────────────────
// NEW: solves the "6hr staff vs 9hr staff, alag timing" problem.
// Each user gets assigned a Shift; status/late calculation uses THIS, not a
// hardcoded 8-hour rule.

export interface Shift {
  id: string
  branchId: string
  name: string                 // "Full Time - 9hr", "Part Time - 6hr"
  minimumWorkingHours: number
  checkInTime: string          // "09:00" (24hr)
  checkOutTime: string | null  // "18:00" — informational
  gracePeriodMinutes: number
  isActive: boolean
  createdAt: string
  updatedAt: string
}

// Lightweight shift info embedded inside Attendance/User responses
export interface ShiftSummary {
  id: string
  name: string
  minimumWorkingHours: number
}

// ─── Core Models ──────────────────────────────────────────────────────────────

export interface Attendance {
  id: string
  userId: string
  branchId: string
  shiftId: string | null
  date: string
  checkInTime: string | null
  checkOutTime: string | null
  totalHours: number | null
  status: AttendanceStatus
  isLate: boolean
  notes: string | null
  createdAt: string
  updatedAt: string
}

export interface AttendanceWithUser extends Attendance {
  user: {
    id: string
    name: string
    email: string
    role: string
    branchId: string | null
  }
  shift?: ShiftSummary | null
}

export interface AttendanceSettings {
  id: string
  branchId: string
  minimumWorkingHours: number | null
  workStartTime: string | null
  workEndTime: string | null
  createdAt: string
  updatedAt: string
}

// ─── Response Shapes ─────────────────────────────────────────────────────────

export interface TodayStatusResponse {
  attendance: Attendance | null
  minimumWorkingHours: number | null
  shiftSource: 'shift' | 'branch-settings'   // NEW — tells frontend whether this came from user's own shift or branch fallback
  allowedCheckoutAt: string | null
  currentlyCheckedIn: boolean                // NEW — true when checked in but not checked out yet
}

export interface AllAttendanceResponse {
  records: AttendanceWithUser[]
  total: number
  page: number
  limit: number
}

export interface UserMonthlyAttendanceResponse {
  user: {
    id: string
    name: string
    email: string
    role: string
    shift?: ShiftSummary | null
  }
  records: Attendance[]
  summary: {
    present: number
    halfDay: number
    absent: number
    leave: number         // NEW
    lateCount: number     // NEW
    totalHours: number
  }
  month: number
  year: number
}

// ─── Monthly Report (Admin export) ──────────────────────────────────────────

export interface MonthlyReportRow {
  userId: string
  name: string
  email: string
  role: string
  shiftName: string
  minimumWorkingHours: number | null
  present: number
  halfDay: number
  absent: number
  leave: number
  lateCount: number
  totalHours: number
}

export interface MonthlyReportResponse {
  report: MonthlyReportRow[]
  month: number
  year: number
}

// ─── Payloads ─────────────────────────────────────────────────────────────────

export interface UpdateAttendanceSettingsPayload {
  minimumWorkingHours?: number | null
  workStartTime?: string | null
  workEndTime?: string | null
  branchId?: string
}

export interface GetAllAttendanceParams {
  month?: number
  year?: number
  startDate?: string
  endDate?: string
  userId?: string
  branchId?: string
  status?: AttendanceStatus
  page?: number
  limit?: number
}

export interface GetUserAttendanceParams {
  month?: number
  year?: number
}

export interface EditAttendancePayload {
  checkInTime?: string | null
  checkOutTime?: string | null
  status?: AttendanceStatus
  notes?: string | null
}

export interface MarkLeavePayload {
  date: string
  notes?: string | null
}

// ─── NEW: Shift payloads ──────────────────────────────────────────────────────

export interface CreateShiftPayload {
  name: string
  minimumWorkingHours: number
  checkInTime: string
  checkOutTime?: string | null
  gracePeriodMinutes?: number
  branchId?: string
}

export interface UpdateShiftPayload {
  name?: string
  minimumWorkingHours?: number
  checkInTime?: string
  checkOutTime?: string | null
  gracePeriodMinutes?: number
  isActive?: boolean
}

export interface GetMonthlyReportParams {
  month: number
  year: number
  branchId?: string
}