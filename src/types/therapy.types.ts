// Therapy, packages & payroll. Money from the API is integer paise.
export type Attendance = 'PRESENT' | 'MAKEUP' | 'ABSENT_NOT_INFORMED' | 'ABSENT_INFORMED' | 'CANCELLED_BY_CLINIC' | 'RESCHEDULED'
export type PayModel = 'PERCENTAGE' | 'FIXED' | 'HYBRID' | 'PER_SESSION_FLAT'
export type PackageState = 'ACTIVE' | 'ENDING' | 'FINISHED' | 'CANCELLED'

export interface Ref { id: string; name: string }
export interface ChildRef { id: string; code: string; name: string }

export interface TherapyType {
  id: string; name: string; shortName: string | null; isAssessment: boolean; isGroup: boolean
  defaultFeePaise: number; defaultPackageSessions: number; active: boolean; position: number
}
export interface PayTerm {
  id: string; model: PayModel; shareBp: number | null; fixedMonthlyPaise: number | null
  hybridBasePaise: number | null; hybridTargetSessions: number | null; hybridShareBp: number | null
  flatPerSessionPaise: number | null; effectiveFrom: string; note: string | null; createdAt: string
}
export interface Therapist {
  id: string; code: string; name: string; phone: string | null; qualification: string | null; rciRegNo: string | null
  experienceYears: number | null; joinedOn: string | null; branchId: string; status: 'ACTIVE' | 'INACTIVE'
  workingHours: string | null; userId: string | null
  branch?: Ref
  therapies: { therapyType: { id: string; name: string; shortName?: string | null } }[]
  aliases?: { id: string; alias: string }[]
  payTerms?: PayTerm[]
  sessionsMonth?: number; childrenMonth?: number
}
export interface Child {
  id: string; code: string; name: string; dob: string | null; gender: string | null
  parentName: string | null; parentRelation: string | null; phone: string | null; whatsappPhone: string | null
  address: string | null; mainConcern: string | null; referredBy: string | null; joinedOn: string
  branchId: string; status: 'ACTIVE' | 'ON_HOLD' | 'DISCHARGED'; notes: string | null
  branch?: Ref
}
export interface Schedule {
  id: string; childId: string; therapyTypeId: string; therapistId: string; weekday: number
  startTime: string; endTime: string | null; activeFrom: string; activeTo: string | null
  therapyType: Ref; therapist: Ref
}
export interface Session {
  id: string; date: string; childId: string; therapyTypeId: string; therapistId: string; packageId: string | null
  startTime: string | null; endTime: string | null; attendance: Attendance; note: string | null; groupKey: string | null
  feePerSessionPaise: number; shareBp: number | null; payModel: PayModel | null; therapistEarningPaise: number
  countsForPackage: boolean; countsForPay: boolean; countsAsSession: boolean; unpaidSession: boolean; payrollMonth: string
  child: ChildRef; therapyType: { id: string; name: string; isAssessment: boolean; isGroup: boolean }; therapist: Ref
}
export interface PackageView { id: string; used: number; left: number; total: number; state: PackageState }
export interface TodayRow {
  kind: 'SCHEDULED' | 'EXTRA' | 'GROUP'
  key?: string; scheduleId?: string; startTime: string | null; endTime: string | null
  child?: ChildRef & { dob?: string | null }; therapyType: TherapyType; therapist: Ref
  session?: Session | null; package?: PackageView | null
  children?: { child: ChildRef; session: Session | null }[]
}
export interface TodayData {
  date: string
  kpis: { scheduled: number; present: number; absent: number; toMark: number; packagesEnding: number }
  rows: TodayRow[]
}
export interface Preview {
  packageBefore: number | null; packageAfter: number | null; packageTotal: number | null; unpaidSession: boolean
  therapist: string; therapistBefore: number; therapistAfter: number
  therapy: string; therapyBefore: number; therapyAfter: number; month: string
  countsForPackage: boolean; countsForPay: boolean
}
export interface TherapyPackage {
  id: string; childId: string; therapyTypeId: string; therapistId: string | null; totalSessions: number
  amountTotalPaise: number; startDate: string; status: 'ACTIVE' | 'FINISHED' | 'CANCELLED'; renewedFromId: string | null; notes: string | null
  used: number; left: number; state: PackageState
  therapyType: Ref; therapist: Ref | null
  child: ChildRef & { parentName: string | null; phone: string | null; whatsappPhone: string | null }
  amountPaidPaise: number; amountDuePaise: number
  lastPayment: { paidOn: string; amountPaise: number; mode: string } | null
  // renewals / profile extras
  dueDays?: number; lastReminder?: { sentAt: string; template: string } | null; ending?: boolean; paymentDue?: boolean
  schedule?: string; scheduleTherapist?: string | null; estimatedEnd?: string | null; needsReminder?: boolean
}
export interface Goal {
  id: string; childId: string; therapistId: string | null; therapyTypeId: string | null; title: string
  status: 'NOT_STARTED' | 'IN_PROGRESS' | 'ACHIEVED' | 'DROPPED'; progressPercent: number
  targetDate: string | null; achievedOn: string | null; notes: string | null; createdAt: string
}
export interface ProgressNote { id: string; type: 'ASSESSMENT' | 'PROGRESS_REPORT' | 'REASSESSMENT' | 'NOTE'; date: string; title: string; summary: string | null; therapistId: string | null }
export interface Payment { id: string; childId: string; packageId: string | null; amountPaise: number; mode: string; paidOn: string; reference: string | null; note: string | null; child?: ChildRef }
export interface ChildProfile {
  child: Child; month: string; year: string
  kpis: { sessionsMonth: number; sessionsYear: number; attendancePercent: number | null; amountDuePaise: number; unlinkedPaidPaise: number }
  perMonth: { month: string; sessions: number }[]
  packages: TherapyPackage[]; schedule: Schedule[]; goals: Goal[]; notes: ProgressNote[]
  reminders: { id: string; packageId: string | null; template: string; sentAt: string }[]
  sessions: Session[]
}
export interface TherapistProfile {
  therapist: Therapist; month: string; year: string
  kpis: { sessionsMonth: number; sessionsYear: number; activeChildren: number; newChildren: number; assessmentsMonth: number; assessmentsYear: number; absencesMonth: number; avgPerDay: number }
  children: { child: ChildRef; therapy: string; sessionsMonth: number; sessionsYear: number; lastSession: string; goal: { title: string; status: Goal['status']; progressPercent: number } | null }[]
  perMonth: { month: string; sessions: number }[]
  mix: { name: string; count: number }[]
  assessments: { date: string; child: ChildRef; therapy: string }[]
}
export interface Overview {
  period: 'month' | 'year'; month: string; year: string
  kpis: { totalSessions: number; totalYear: number; activeChildren: number; newAdmissions: number; assessments: number; assessmentMix: Record<string, number>; attendancePercent: number | null; absences: number; packagesRenewed: number; needRenewal: number }
  therapyRows: { id: string; name: string; isAssessment: boolean; month: number; year: number }[]
  therapistRows: { id: string; name: string; therapies: string[]; month: number; year: number; children: number }[]
  childRows: { child: ChildRef; total: number; byTherapist: { name: string; count: number }[] }[]
  perDay: { date?: string; month?: string; weekday?: number; sessions: number }[]
  totals: { therapyMonth: number; therapyYear: number; therapistMonth: number; therapistYear: number; children: number }
}
export interface Renewals {
  kpis: { ending: number; finished: number; duePaise: number; dueChildren: number; active: number }
  counts: { needs_action: number; payment_due: number; reminder_sent: number; all: number }
  rows: TherapyPackage[]; threshold: number; paymentDueDays: number
}
export interface WhatsAppMessage { template: string; label: string; text: string; phone: string | null; phoneMissing: boolean; link: string | null; childName: string }
export interface TherapySettings {
  clinicName: string; packageAlertThreshold: number; paymentDueDays: number; paidLeavesPerMonth: number; perDayDivisor: number
  incentivePerAdmissionPaise: number; timeFormat: '12h' | '24h'; staffEditDays: number
  attendanceRules: Record<Attendance, { package: boolean; pay: boolean; session: boolean }>
  whatsappTemplates: Record<string, { label: string; text: string }>
}
export interface PayrollLine {
  personType: 'THERAPIST' | 'STAFF'; personId: string; name: string; role?: string | null; branchId: string; branchName?: string | null
  therapies?: string[] | null; model?: PayModel | null; shareBp?: number | null; fixedMonthlyPaise?: number | null
  grossPaise: number; deductionsPaise: number; additionsPaise: number; netPaise: number
  status: 'PENDING' | 'PAID'; paidOn: string | null; mode: string | null
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  breakdown: Record<string, any>
}
export interface PayrollDashboard {
  month: string; status: 'DRAFT' | 'FINALISED' | 'SENT'; sentAt: string | null
  totalPaise: number; therapistsPaise: number; staffPaise: number
  previous: { month: string; totalPaise: number } | null
  paidPaise: number; pendingPaise: number; pendingCount: number; paidSessions: number
  yearSoFar: { from: string; to: string; therapistsPaise: number; staffPaise: number }
  series: { month: string; therapistsPaise: number; staffPaise: number }[]
  clinicKeeps: { billedPaise: number; paidPaise: number; keepsPaise: number; percent: number | null; sessions: number }
  therapists: PayrollLine[]; staff: PayrollLine[]
}
export interface TherapistSalary {
  therapist: Therapist & { payTerms: PayTerm[] }; month: string; runStatus: string; line: PayrollLine | null
  rows: { child: ChildRef; therapy: string; isAssessment: boolean; feePaise: number; shareBp: number | null; payModel: PayModel | null; perSessionPaise: number | null; sessions: number; unpaid: number; earningPaise: number; from: string; to: string }[]
  totals: { sessions: number; billedPaise: number; earningPaise: number; children: number }
  payment: { status: 'PENDING' | 'PAID'; paidOn: string | null; mode: string | null }
  yearEarnedPaise: number
  rateChanges: { id: string; childId: string; feePerSessionPaise: number; effectiveFrom: string; note: string | null; child: { name: string } }[]
  payTerms: PayTerm[]
}
export interface StaffMember {
  id: string; name: string; role: string; branchId: string; phone: string | null; joinedOn: string | null; status: 'ACTIVE' | 'INACTIVE'
  branch: Ref; salaries: { id: string; monthlySalaryPaise: number; effectiveFromMonth: string; note: string | null }[]
  currentSalaryPaise?: number
  advances: { id: string; amountPaise: number; givenOn: string; monthlyRecoveryPaise: number; note: string | null; cut?: number; recoveredBefore?: number; remainingAfter?: number; instalment?: number; instalments?: number }[]
}
export interface StaffSalary {
  month: string; runStatus: string; workingDays: number
  lines: PayrollLine[]
  totals: { grossPaise: number; deductionsPaise: number; additionsPaise: number; netPaise: number }
  staff: StaffMember[]
  rules: { perDayDivisor: number; paidLeavesPerMonth: number; incentivePerAdmissionPaise: number }
}

// Google Sheet import
export interface ImportCount { name: string; count: number }
export interface ImportAnalysis {
  total: number; ready: number; missing: number; badDateCount: number; badDates: { line: number; value: string }[]
  unknownTherapists: ImportCount[]; unknownTherapies: ImportCount[]
  unknownChildren: (ImportCount & { suggestions: { id: string; code: string; name: string; parentName?: string | null }[] })[]
  from: string | null; to: string | null
  perMonth: { month: string; byTherapist: Record<string, number>; total: number }[]
  therapists: { id: string; name: string; code?: string }[]; types: { id: string; name: string }[]
  attendance: Record<string, number>
}
export interface ImportResult { imported: number; duplicates: number; locked: number; skipped: number; errors: { line: number; message: string }[]; childrenCreated: { raw: string; id: string; code: string }[] }
