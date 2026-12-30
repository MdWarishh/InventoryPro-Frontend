'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'
import Link from 'next/link'
import { Loader2 } from 'lucide-react'
import ChallanForm from '../../_components/ChallanForm'
import { deliveryChallanService as svc, apiError } from '@/services/deliveryChallan.service'
import type { DeliveryChallan } from '@/types/deliveryChallan.types'

export default function EditDeliveryChallanPage() {
  const { id } = useParams<{ id: string }>()
  const [challan, setChallan] = useState<DeliveryChallan | null>(null)
  const [error, setError] = useState('')
  useEffect(() => { svc.get(id).then(setChallan).catch(e => setError(apiError(e, 'Could not load the challan'))) }, [id])

  if (error) return (
    <div className="p-10 text-center text-sm text-zinc-500">
      {error} · <Link href="/dashboard/delivery-challans" className="text-violet-600 hover:underline">Back to challans</Link>
    </div>
  )
  if (!challan) return <div className="p-16 flex justify-center"><Loader2 className="w-6 h-6 animate-spin text-zinc-400" /></div>
  return <ChallanForm challan={challan} />
}
