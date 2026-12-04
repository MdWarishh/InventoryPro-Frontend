'use client'

import { useEffect, useRef } from 'react'
import type { QueryClient } from '@tanstack/react-query'

// Fired (on window) whenever stock / dealer inventory changes — by an SSE push from
// the server, or locally right after this tab saves a stock transaction.
export const INVENTORY_CHANGED_EVENT = 'inventory-changed'

export interface InventoryChangedDetail {
  branchId?: string | null
  dealerId?: string | null
  reason?: string
}

// React Query keys that hold stock / dealer figures.
const INVENTORY_QUERY_PREFIXES = [
  'dashboard-stats', 'dealers-overview-stats', 'dealers', 'dealer', 'stock', 'products',
  'products-list', 'serials-available', 'sales', 'invoices', 'dashboard-sales-chart', 'low-stock',
]

/** Mark every inventory-related query stale (active ones refetch) and notify listeners. */
export function broadcastInventoryChanged(queryClient: QueryClient | null, detail: InventoryChangedDetail = {}) {
  if (queryClient) {
    queryClient.invalidateQueries({
      predicate: (q) => {
        const head = String(q.queryKey?.[0] ?? '')
        return INVENTORY_QUERY_PREFIXES.some((p) => head === p || head.startsWith(`${p}-`))
      },
    })
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent<InventoryChangedDetail>(INVENTORY_CHANGED_EVENT, { detail }))
  }
}

/**
 * For pages that fetch with useEffect (not React Query): re-run `reload` when
 * inventory changes or the tab regains focus. Debounced so a burst of events
 * causes one request.
 */
export function useInventoryRefresh(reload: () => void, opts: { dealerId?: string | null } = {}) {
  const reloadRef = useRef(reload)
  reloadRef.current = reload

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | null = null
    const trigger = () => {
      if (timer) clearTimeout(timer)
      timer = setTimeout(() => reloadRef.current(), 250)
    }
    const onChange = (e: Event) => {
      const d = (e as CustomEvent<InventoryChangedDetail>).detail
      if (opts.dealerId && d?.dealerId && d.dealerId !== opts.dealerId) return
      trigger()
    }
    const onVisible = () => { if (document.visibilityState === 'visible') trigger() }
    window.addEventListener(INVENTORY_CHANGED_EVENT, onChange)
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      if (timer) clearTimeout(timer)
      window.removeEventListener(INVENTORY_CHANGED_EVENT, onChange)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [opts.dealerId])
}
