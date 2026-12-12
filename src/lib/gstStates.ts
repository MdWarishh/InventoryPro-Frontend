// GST state codes (first two digits of a GSTIN) used for "Place of Supply".
// Keep in sync with the backend's src/utils/gstStates.js.
export const GST_STATES: { code: string; name: string }[] = [
  { code: '01', name: 'Jammu and Kashmir' },
  { code: '02', name: 'Himachal Pradesh' },
  { code: '03', name: 'Punjab' },
  { code: '04', name: 'Chandigarh' },
  { code: '05', name: 'Uttarakhand' },
  { code: '06', name: 'Haryana' },
  { code: '07', name: 'Delhi' },
  { code: '08', name: 'Rajasthan' },
  { code: '09', name: 'Uttar Pradesh' },
  { code: '10', name: 'Bihar' },
  { code: '11', name: 'Sikkim' },
  { code: '12', name: 'Arunachal Pradesh' },
  { code: '13', name: 'Nagaland' },
  { code: '14', name: 'Manipur' },
  { code: '15', name: 'Mizoram' },
  { code: '16', name: 'Tripura' },
  { code: '17', name: 'Meghalaya' },
  { code: '18', name: 'Assam' },
  { code: '19', name: 'West Bengal' },
  { code: '20', name: 'Jharkhand' },
  { code: '21', name: 'Odisha' },
  { code: '22', name: 'Chhattisgarh' },
  { code: '23', name: 'Madhya Pradesh' },
  { code: '24', name: 'Gujarat' },
  { code: '26', name: 'Dadra and Nagar Haveli and Daman and Diu' },
  { code: '27', name: 'Maharashtra' },
  { code: '29', name: 'Karnataka' },
  { code: '30', name: 'Goa' },
  { code: '31', name: 'Lakshadweep' },
  { code: '32', name: 'Kerala' },
  { code: '33', name: 'Tamil Nadu' },
  { code: '34', name: 'Puducherry' },
  { code: '35', name: 'Andaman and Nicobar Islands' },
  { code: '36', name: 'Telangana' },
  { code: '37', name: 'Andhra Pradesh' },
  { code: '38', name: 'Ladakh' },
  { code: '96', name: 'Other Country' },
  { code: '97', name: 'Other Territory' },
]

const norm = (s: string) => s.toLowerCase().replace(/[^a-z]/g, '')

/** State code from a GSTIN ("09ABCDE1234F1Z5" → "09"), or '' if not a known state. */
export function stateCodeFromGSTIN(gstin?: string | null): string {
  const c = (gstin ?? '').trim().slice(0, 2)
  return /^\d\d$/.test(c) && GST_STATES.some(s => s.code === c) ? c : ''
}

/** State code from a typed state name ("Uttar Pradesh", "UP " won't match), or ''. */
export function stateCodeFromName(name?: string | null): string {
  const n = norm(name ?? '')
  if (!n) return ''
  if (n === 'newdelhi' || n === 'nctofdelhi') return '07'
  return GST_STATES.find(s => norm(s.name) === n)?.code ?? ''
}

/** "Uttar Pradesh (09)" for an invoice: its own place of supply, else the branch default. */
export function placeOfSupplyLabel(
  invoice: { placeOfSupply?: string | null; placeOfSupplyCode?: string | null },
  settings?: { placeOfSupply?: string | null; placeOfSupplyCode?: string | null } | null,
): string {
  const src = invoice.placeOfSupply ? invoice : settings
  if (!src?.placeOfSupply) return ''
  return `${src.placeOfSupply}${src.placeOfSupplyCode ? ` (${src.placeOfSupplyCode})` : ''}`
}
