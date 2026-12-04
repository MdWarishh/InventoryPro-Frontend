'use client'

import { useEffect, useState, useCallback } from 'react'
import { useInventoryRefresh } from '@/hooks/useInventoryRefresh'
import { Package, TrendingUp, AlertCircle, Plus, RefreshCw, BarChart3, Boxes, Undo2, History, Download } from 'lucide-react'
import { dealersService } from '@/services/dealers.service'
import type {
  StockSummaryItem,
  CreateDealerStockInPayload,
} from '@/types/dealers.types'
import GiveStockModal from './GiveStockModal'
import SalesReturnModal, { type CreateSalesReturnPayload } from './SalesReturnModal'
import AddHistoricalStockModal, { type AddHistoricalStockPayload } from './AddHistoricalStockModal'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Progress } from '@/components/ui/progress'
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { toast } from 'sonner'

interface Props {
  dealerId: string
  dealerName: string
}

const fmt = (n: number) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(n)

export default function StockSummaryTab({ dealerId, dealerName }: Props) {
  const [summary, setSummary] = useState<StockSummaryItem[]>([])
  const [monthlySaleAmount, setMonthlySaleAmount] = useState(0)
  const [totalSaleThisYear, setTotalSaleThisYear] = useState(0)
  const [averageOrderValue, setAverageOrderValue] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [giveOpen, setGiveOpen] = useState(false)
  const [returnOpen, setReturnOpen] = useState(false)
  const [historicalOpen, setHistoricalOpen] = useState(false)
  const [historicalLoading, setHistoricalLoading] = useState(false)

  // ✅ Export report — date range
  const [exportStart, setExportStart] = useState('')
  const [exportEnd, setExportEnd] = useState('')
  const [exporting, setExporting] = useState(false)

  const load = useCallback(async (silent: boolean = false) => {
    try {
      if (silent !== true) setLoading(true)
      setError(null)
      const res = await dealersService.getStockSummary(dealerId)
      setSummary(res.data.summary)
      setMonthlySaleAmount(res.data.monthlySaleAmount)
      setTotalSaleThisYear(res.data.totalSaleThisYear)
      setAverageOrderValue(res.data.averageOrderValue)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load')
    } finally {
      setLoading(false)
    }
  }, [dealerId])

  useEffect(() => { load() }, [load])
  // Keep "in hand" figures live after invoices / returns (no manual refresh).
  useInventoryRefresh(() => load(true), { dealerId })

  const handleGiveStock = async (data: CreateDealerStockInPayload) => {
    await dealersService.createStockIn(dealerId, data)
    setGiveOpen(false)
    load()
  }

  const handleSalesReturn = async (data: CreateSalesReturnPayload) => {
    await dealersService.createSalesReturn(dealerId, data)
    setReturnOpen(false)
    load()
  }

  const handleHistoricalStock = async (data: AddHistoricalStockPayload) => {
    setHistoricalLoading(true)
    try {
      await dealersService.addHistoricalStock(dealerId, data)
      setHistoricalOpen(false)
      load()
    } finally {
      setHistoricalLoading(false)
    }
  }

  const handleExport = async () => {
    setExporting(true)
    try {
      const blob = await dealersService.exportStockReport(dealerId, exportStart || undefined, exportEnd || undefined)
      const url = window.URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = `${dealerName.replace(/\s+/g, '_')}_stock_report.xlsx`
      document.body.appendChild(a)
      a.click()
      a.remove()
      window.URL.revokeObjectURL(url)
      toast.success('Report downloaded')
    } catch (e) {
      toast.error('Failed to export report')
    } finally {
      setExporting(false)
    }
  }

  // ✅ Current Stock (with dealer right now) — sum of currentStock across all products
  const totalCurrentStock = summary.reduce((s, i) => s + (i.currentStock ?? 0), 0)

  // ✅ Stock Breakdown — Total Sold vs Total Pending, percentage-based
  const totalSoldOverall = summary.reduce((s, i) => s + (i.totalSoldQty ?? 0), 0)
  const totalPendingOverall = summary.reduce((s, i) => s + (i.totalPending ?? 0), 0)
  const totalOverall = totalSoldOverall + totalPendingOverall
  const percentSoldOverall = totalOverall > 0 ? Math.round((totalSoldOverall / totalOverall) * 100) : 0

  const pieData = [
    { name: 'Total Sold',    value: totalSoldOverall,    color: 'hsl(142 71% 45%)' },
    { name: 'Total Pending', value: totalPendingOverall, color: 'hsl(221 83% 53%)' },
  ].filter((d) => d.value > 0)

  if (loading) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24 rounded-xl" />)}
        </div>
        <Skeleton className="h-56 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex items-center gap-3 p-4 rounded-lg bg-destructive/10 text-destructive text-sm">
        <AlertCircle size={15} className="shrink-0" />
        <span className="flex-1">{error}</span>
        <Button variant="ghost" size="sm" onClick={() => load()} className="text-destructive hover:text-destructive shrink-0">
          Retry
        </Button>
      </div>
    )
  }

  return (
    <>
      <div className="space-y-5">

        {/* ── Action Bar ── */}
        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2 flex-wrap">
            <Button size="sm" onClick={() => setGiveOpen(true)} className="gap-1.5">
              <Package className="w-3.5 h-3.5" />
              Give Stock
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setReturnOpen(true)}
              disabled={totalCurrentStock === 0 || loading}
              className="gap-1.5 border-amber-200 text-amber-700 hover:bg-amber-50 hover:text-amber-800 dark:border-amber-800 dark:text-amber-400 dark:hover:bg-amber-950/40 disabled:opacity-40"
            >
              <Undo2 className="w-3.5 h-3.5" />
              Sales Return
            </Button>

            <div className="w-px h-5 bg-border" />

            <Button
              size="sm"
              variant="outline"
              onClick={() => setHistoricalOpen(true)}
              className="gap-1.5 border-indigo-200 text-indigo-600 hover:bg-indigo-50 hover:text-indigo-700 dark:border-indigo-800 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
            >
              <History className="w-3.5 h-3.5" />
              Add Stock
              <Badge
                variant="outline"
                className="ml-0.5 text-[9px] px-1 py-0 h-3.5 border-indigo-300 text-indigo-500 dark:border-indigo-700 leading-none"
              >
                Historical
              </Badge>
            </Button>
          </div>

          <Button
            variant="ghost" size="icon"
            onClick={() => load()}
            className="h-8 w-8 text-muted-foreground hover:text-foreground"
          >
            <RefreshCw className="w-3.5 h-3.5" />
          </Button>
        </div>

        {summary.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center py-16 gap-3 text-center">
              <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center">
                <Package className="w-7 h-7 text-muted-foreground" />
              </div>
              <p className="font-semibold text-foreground">No stock assigned yet</p>
              <p className="text-sm text-muted-foreground max-w-xs">
                Give stock from your branch inventory, or add a historical entry for older records
              </p>
              <div className="flex items-center gap-2 mt-2 flex-wrap justify-center">
                <Button size="sm" className="gap-1.5" onClick={() => setGiveOpen(true)}>
                  <Plus className="w-3.5 h-3.5" />
                  Give First Stock
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  className="gap-1.5 border-indigo-200 text-indigo-600 hover:bg-indigo-50"
                  onClick={() => setHistoricalOpen(true)}
                >
                  <History className="w-3.5 h-3.5" />
                  Add Historical
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <>
            {/* ── Stats Cards — Current Stock / Total Sale / Monthly Sale / Average Order Value ── */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
              <Card className="bg-blue-50/50 border-blue-100 dark:bg-blue-950/20 dark:border-blue-900">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Current Stock</p>
                  <p className="text-2xl font-bold tabular-nums text-blue-600 dark:text-blue-400">{totalCurrentStock}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">units given</p>
                </CardContent>
              </Card>

              <Card className="bg-emerald-50/50 border-emerald-100 dark:bg-emerald-950/20 dark:border-emerald-900">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Total Sale</p>
                  <p className="text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">{totalSaleThisYear}</p>
                  <p className="text-[10px] text-muted-foreground mt-0.5">This year</p>
                </CardContent>
              </Card>

              <Card className="bg-violet-50/50 border-violet-100 dark:bg-violet-950/20 dark:border-violet-900">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Monthly Sale</p>
                  <p className="text-2xl font-bold tabular-nums text-violet-600 dark:text-violet-400">{fmt(monthlySaleAmount)}</p>
                </CardContent>
              </Card>

              <Card className="bg-rose-50/50 border-rose-100 dark:bg-rose-950/20 dark:border-rose-900">
                <CardContent className="pt-4 pb-4">
                  <p className="text-xs text-muted-foreground uppercase tracking-wider font-medium mb-1">Average Order Value</p>
                  <p className="text-2xl font-bold tabular-nums text-rose-600 dark:text-rose-400">{fmt(averageOrderValue)}</p>
                </CardContent>
              </Card>
            </div>

            {/* ── Export Report ── */}
            <Card>
              <CardContent className="pt-4 pb-4">
                <div className="flex items-center gap-2 flex-wrap">
                  <Download className="w-4 h-4 text-muted-foreground shrink-0" />
                  <span className="text-xs font-medium text-foreground shrink-0">Monthly Report:</span>
                  <Input
                    type="date"
                    value={exportStart}
                    onChange={(e) => setExportStart(e.target.value)}
                    className="h-8 text-xs w-auto"
                  />
                  <span className="text-xs text-muted-foreground">to</span>
                  <Input
                    type="date"
                    value={exportEnd}
                    onChange={(e) => setExportEnd(e.target.value)}
                    className="h-8 text-xs w-auto"
                  />
                  <Button
                    size="sm"
                    variant="outline"
                    className="gap-1.5 ml-auto"
                    onClick={handleExport}
                    disabled={exporting}
                  >
                    <Download className="w-3.5 h-3.5" />
                    {exporting ? 'Exporting…' : 'Export Excel'}
                  </Button>
                </div>
              </CardContent>
            </Card>

            {/* ── Chart + Table row ── */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

              {/* Pie Chart — Total Sold vs Total Pending */}
              {pieData.length > 0 && (
                <Card className="lg:col-span-1">
                  <CardHeader className="pb-0">
                    <CardTitle className="text-sm font-semibold flex items-center gap-2">
                      <BarChart3 className="w-4 h-4 text-violet-500" />
                      Stock Breakdown
                    </CardTitle>
                    <CardDescription className="text-xs">Sold vs pending overall</CardDescription>
                  </CardHeader>
                  <CardContent className="pt-2">
                    <ResponsiveContainer width="100%" height={200}>
                      <PieChart>
                        <Pie
                          data={pieData}
                          cx="50%"
                          cy="50%"
                          innerRadius={55}
                          outerRadius={80}
                          paddingAngle={3}
                          dataKey="value"
                        >
                          {pieData.map((entry, index) => (
                            <Cell key={index} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip
                          contentStyle={{
                            borderRadius: 8,
                            border: '1px solid hsl(var(--border))',
                            background: 'hsl(var(--background))',
                            fontSize: 12,
                          }}
                        />
                        <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
                      </PieChart>
                    </ResponsiveContainer>
                    <div className="mt-1 text-center">
                      <p className="text-xs text-muted-foreground">
                        {percentSoldOverall}% sold overall
                      </p>
                    </div>
                  </CardContent>
                </Card>
              )}

              {/* Product Table — Current Stock ↔ Total Stock swapped positions */}
              <Card className={pieData.length > 0 ? 'lg:col-span-2' : 'lg:col-span-3'}>
                <CardHeader className="pb-2">
                  <CardTitle className="text-sm font-semibold flex items-center gap-2">
                    <Boxes className="w-4 h-4 text-blue-500" />
                    Product-wise Breakdown
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <div className="overflow-x-auto">
                    <Table>
                      <TableHeader>
                        <TableRow className="bg-muted/40 hover:bg-muted/40">
                          <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">Product</TableHead>
                          <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right leading-tight">
                            <span className="block">Current</span>
                            <span className="block">Stock</span>
                          </TableHead>
                          <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">Sold</TableHead>
                          <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground text-right">Total Stock</TableHead>
                          <TableHead className="text-xs font-semibold uppercase tracking-wider text-muted-foreground min-w-[120px]">Sold %</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {summary.map((item) => {
                          const { product, currentStock, totalSoldQty, totalStock, percentSold, isHistoricalOnly } = item
                          return (
                            <TableRow key={product.id ?? product.name} className="hover:bg-muted/30">
                              <TableCell>
                                <div className="flex items-center gap-2 flex-wrap">
                                  <span className="font-semibold text-sm text-foreground">{product.name}</span>
                                  {product.sku && (
                                    <Badge variant="outline" className="font-mono text-[10px] px-1.5 py-0 h-4">
                                      {product.sku}
                                    </Badge>
                                  )}
                                  {isHistoricalOnly && (
                                    <Badge
                                      variant="outline"
                                      className="text-[9px] px-1.5 py-0 h-4 border-indigo-300 text-indigo-500 dark:border-indigo-700"
                                    >
                                      historical
                                    </Badge>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className="text-right">
                                <Badge
                                  variant={currentStock === 0 ? 'destructive' : currentStock < 5 ? 'outline' : 'secondary'}
                                  className={
                                    currentStock === 0
                                      ? ''
                                      : currentStock < 5
                                      ? 'border-amber-300 text-amber-700 bg-amber-50 dark:border-amber-700 dark:text-amber-400 dark:bg-amber-950/30'
                                      : 'text-foreground'
                                  }
                                >
                                  {currentStock}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right tabular-nums text-sm text-emerald-600 dark:text-emerald-400 font-medium">
                                {totalSoldQty}
                              </TableCell>
                              <TableCell className="text-right tabular-nums text-sm text-blue-600 dark:text-blue-400 font-medium">
                                {totalStock}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <Progress value={percentSold} className="h-1.5 flex-1" />
                                  <span className="text-xs text-muted-foreground tabular-nums w-8 text-right">{percentSold}%</span>
                                </div>
                              </TableCell>
                            </TableRow>
                          )
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>

      <GiveStockModal
        open={giveOpen}
        onClose={() => setGiveOpen(false)}
        onSubmit={handleGiveStock}
        dealerName={dealerName}
      />
      <SalesReturnModal
        open={returnOpen}
        onClose={() => setReturnOpen(false)}
        onSubmit={handleSalesReturn}
        dealerName={dealerName}
        dealerId={dealerId}
        stockSummary={summary}
      />
      <AddHistoricalStockModal
        open={historicalOpen}
        onClose={() => setHistoricalOpen(false)}
        onSubmit={handleHistoricalStock}
        dealerName={dealerName}
        loading={historicalLoading}
      />
    </>
  )
}