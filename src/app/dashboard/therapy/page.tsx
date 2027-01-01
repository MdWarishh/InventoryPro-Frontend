'use client'

import { useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/hooks/useAuth'
import { NoAccess } from '@/components/ui/NoAccess'
import type { ModuleKey } from '@/config/nav.config'

const PAGES: [ModuleKey, string][] = [
  ['THERAPY_SESSIONS', 'today'], ['CHILDREN', 'children'], ['THERAPISTS', 'therapists'],
  ['THERAPY_PACKAGES', 'packages'], ['PAYROLL', 'salary'], ['THERAPY_SETTINGS', 'settings'],
]

export default function TherapyHome() {
  const router = useRouter()
  const { hasPermission } = useAuth()
  const first = PAGES.find(([m]) => hasPermission(m, 'canView'))
  useEffect(() => { if (first) router.replace(`/dashboard/therapy/${first[1]}`) }, [first, router])
  return first ? null : <NoAccess page="Therapy" />
}
