'use client'

import { GST_STATES } from '@/lib/gstStates'

interface Props {
  value: string                       // GST state code, '' = branch default
  onChange: (code: string) => void
  branchDefault?: string              // e.g. "Delhi (07)" from Invoice Settings
  className?: string
}

export default function PlaceOfSupplySelect({ value, onChange, branchDefault, className }: Props) {
  return (
    <select value={value} onChange={e => onChange(e.target.value)} className={className}>
      <option value="">{branchDefault ? `Branch default — ${branchDefault}` : 'Branch default (Invoice Settings)'}</option>
      {GST_STATES.map(s => (
        <option key={s.code} value={s.code}>{s.code} - {s.name}</option>
      ))}
    </select>
  )
}
