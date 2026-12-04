'use client'

import { useState, useCallback } from 'react'
import { History, Wallet, ShieldOff, BarChart2 } from 'lucide-react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AddExpenseForm } from './_components/AddExpenseForm'
import { ExpenseList } from './_components/ExpenseList'
import { ExpenseStatsCards } from './_components/ExpenseStatsCards'
import { HistoryFilters } from './_components/HistoryFilters'
import { ExpenseYearlyChart } from './_components/ExpenseYearlyChart'
import {
  useExpenses,
  useExpenseStats,
  getCurrentMonthRange,
} from '@/hooks/useExpenses'
import { useAuth } from '@/hooks/useAuth'
import { useBranchFilter } from '@/hooks/useBranchFilter'
import type { ExpenseFilters, StatsFilters } from '@/types/expenses.types'

// ─── No Access State ──────────────────────────────────────────────────────────

function NoAccess() {
  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center">
      <div className="text-center space-y-3">
        <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center mx-auto">
          <ShieldOff className="w-6 h-6 text-zinc-400" />
        </div>
        <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">Access Denied</p>
        <p className="text-xs text-zinc-400">You don't have permission to view expenses.</p>
      </div>
    </div>
  )
}

// ─── Current Month Tab ────────────────────────────────────────────────────────

interface TabProps {
  canCreate: boolean
  canEdit: boolean
  canDelete: boolean
  branchId: string | null
}

function CurrentMonthTab({ canCreate, canEdit, canDelete, branchId }: TabProps) {
  const { startDate, endDate, month, year } = getCurrentMonthRange()
  const [key, setKey] = useState(0)
  const refresh = useCallback(() => setKey((k) => k + 1), [])

  const { expenses, isLoading: listLoading, refetch: refetchList } = useExpenses({
    startDate,
    endDate,
    ...(branchId ? { branchId } : {}),
  })

  const { stats, isLoading: statsLoading, refetch: refetchStats } = useExpenseStats({
    month,
    year,
    ...(branchId ? { branchId } : {}),
  })

  const handleChanged = () => {
    refetchList()
    refetchStats()
    refresh()
  }

  const monthLabel = new Date(year, month - 1).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  })

  return (
    <div className="space-y-4">
      <ExpenseStatsCards stats={stats} isLoading={statsLoading} label={monthLabel} />
      {canCreate && <AddExpenseForm onSuccess={handleChanged} />}
      <ExpenseList
        key={key}
        expenses={expenses}
        isLoading={listLoading}
        onChanged={handleChanged}
        canEdit={canEdit}
        canDelete={canDelete}
      />
    </div>
  )
}

// ─── History Tab ──────────────────────────────────────────────────────────────

const HISTORY_PAGE_SIZE = 50

function HistoryTab({ canEdit, canDelete, branchId }: { canEdit: boolean; canDelete: boolean; branchId: string | null }) {
  // Default = ALL history (paginated). Previously an empty filter made the backend
  // fall back to the current month, so older expenses never appeared here.
  const [listFilters, setListFilters] = useState<ExpenseFilters>({ all: true })
  const [statsFilters, setStatsFilters] = useState<StatsFilters>({ all: true })
  const [page, setPage] = useState(1)

  const mergedListFilters: ExpenseFilters = {
    ...listFilters,
    page,
    limit: HISTORY_PAGE_SIZE,
    ...(branchId ? { branchId } : {}),
  }

  const mergedStatsFilters: StatsFilters = {
    ...statsFilters,
    ...(branchId ? { branchId } : {}),
  }

  const { expenses, total, pages, isLoading: listLoading, refetch: refetchList } = useExpenses(mergedListFilters)
  const { stats, isLoading: statsLoading, refetch: refetchStats } = useExpenseStats(mergedStatsFilters)

  const handleFilter = (f: Partial<ExpenseFilters>) => {
    const hasRange = !!(f.startDate || f.endDate)
    setListFilters(hasRange ? f : { ...f, all: true })
    setStatsFilters(hasRange ? { startDate: f.startDate, endDate: f.endDate } : { all: true })
    setPage(1)
  }

  const handleChanged = () => {
    refetchList()
    refetchStats()
  }

  const rangeLabel = listFilters.all ? 'All Time' : 'Selected Period'

  return (
    <div className="space-y-4">
      <HistoryFilters onFilter={handleFilter} isHistory />
      <ExpenseStatsCards stats={stats} isLoading={statsLoading} label={rangeLabel} />
      <ExpenseList
        expenses={expenses}
        isLoading={listLoading}
        onChanged={handleChanged}
        canEdit={canEdit}
        canDelete={canDelete}
      />
      {pages > 1 && (
        <div className="flex items-center justify-between text-xs text-zinc-500 px-1">
          <span>
            Showing {(page - 1) * HISTORY_PAGE_SIZE + 1}–{Math.min(page * HISTORY_PAGE_SIZE, total)} of {total}
          </span>
          <div className="flex gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1 || listLoading}
              className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-40"
            >
              Previous
            </button>
            <span className="self-center">Page {page} of {pages}</span>
            <button
              onClick={() => setPage((p) => Math.min(pages, p + 1))}
              disabled={page >= pages || listLoading}
              className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

// ─── Yearly Tab ───────────────────────────────────────────────────────────────

function YearlyTab({ branchId }: { branchId: string | null }) {
  return (
    <div className="space-y-4">
      <ExpenseYearlyChart branchId={branchId ?? undefined} />
    </div>
  )
}

// ─── Page ─────────────────────────────────────────────────────────────────────

export default function ExpensesPage() {
  const { hasPermission, isBranchAdmin } = useAuth()
  const { branchId } = useBranchFilter()

  // Mirrors the backend rule (role.middleware hasPermission): SUPER_ADMIN and
  // BRANCH_ADMIN may always manage expenses; STAFF need the EXPENSES permission.
  // Before, branch-admin panels hid Edit/Delete unless an explicit permission row existed.
  const canView   = isBranchAdmin || hasPermission('EXPENSES', 'canView')
  const canCreate = isBranchAdmin || hasPermission('EXPENSES', 'canCreate')
  const canEdit   = isBranchAdmin || hasPermission('EXPENSES', 'canEdit')
  const canDelete = isBranchAdmin || hasPermission('EXPENSES', 'canDelete')

  if (!canView) return <NoAccess />

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 space-y-6">

        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-violet-100 dark:bg-violet-900/30 flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5 text-violet-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-zinc-900 dark:text-zinc-50">Expenses</h1>
            <p className="text-xs text-zinc-500 mt-0.5">Track and manage your business expenses</p>
          </div>
        </div>

        <Tabs defaultValue="current">
          <TabsList className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-1 h-auto rounded-xl shadow-sm">
            <TabsTrigger
              value="current"
              className="text-xs font-medium rounded-lg data-[state=active]:bg-violet-600 data-[state=active]:text-white data-[state=active]:shadow-sm px-4 py-1.5 gap-1.5"
            >
              <Wallet className="w-3.5 h-3.5" />
              This Month
            </TabsTrigger>
            <TabsTrigger
              value="history"
              className="text-xs font-medium rounded-lg data-[state=active]:bg-violet-600 data-[state=active]:text-white data-[state=active]:shadow-sm px-4 py-1.5 gap-1.5"
            >
              <History className="w-3.5 h-3.5" />
              History
            </TabsTrigger>
            <TabsTrigger
              value="yearly"
              className="text-xs font-medium rounded-lg data-[state=active]:bg-violet-600 data-[state=active]:text-white data-[state=active]:shadow-sm px-4 py-1.5 gap-1.5"
            >
              <BarChart2 className="w-3.5 h-3.5" />
              Yearly
            </TabsTrigger>
          </TabsList>

          <TabsContent value="current" className="mt-4">
            <CurrentMonthTab
              canCreate={canCreate}
              canEdit={canEdit}
              canDelete={canDelete}
              branchId={branchId}
            />
          </TabsContent>

          <TabsContent value="history" className="mt-4">
            <HistoryTab
              canEdit={canEdit}
              canDelete={canDelete}
              branchId={branchId}
            />
          </TabsContent>

          <TabsContent value="yearly" className="mt-4">
            <YearlyTab branchId={branchId} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  )
}