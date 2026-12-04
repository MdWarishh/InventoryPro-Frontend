export type PaymentMethod = 'CASH' | 'BANK' | 'UPI' | 'CARD' | 'OTHER'

export interface Expense {
  id: string
  title: string | null
  amount: number
  category: string | null
  paymentMethod: PaymentMethod
  notes: string | null
  date: string
  branchId: string | null
  createdBy: string
  createdAt: string
  updatedAt: string
  createdByUser?: { id: string; name: string }
  branch?: { id: string; name: string } | null
}

export interface ExpenseStats {
  total: number
  count: number
  todayTotal: number
  averageDaily: number
  highestDay: { date: string; amount: number } | null
  categoryBreakdown: { category: string; amount: number }[]
  paymentMethodBreakdown: { method: string; amount: number }[]
  dailyBreakdown: { date: string; amount: number }[]
}

export interface ExpenseListRes {
  data: {
    expenses: Expense[]
    total: number
    page: number
    limit: number
    pages?: number
  }
}

export interface ExpenseStatsRes {
  data: ExpenseStats
}

export interface CreateExpensePayload {
  title?: string
  amount: number
  category?: string
  paymentMethod?: PaymentMethod
  notes?: string
  date?: string
}

export interface ExpenseFilters {
  startDate?: string
  endDate?: string
  month?: number       // ← backend supports month+year directly too
  year?: number        // ← year alone → whole year
  category?: string
  paymentMethod?: PaymentMethod
  page?: number
  limit?: number
  branchId?: string    // branch filter for SUPER_ADMIN
  all?: boolean        // history: no date restriction (paginated)
  search?: string
}

export interface StatsFilters {
  all?: boolean
  month?: number
  year?: number
  startDate?: string
  endDate?: string
  branchId?: string    // branch filter for SUPER_ADMIN
}