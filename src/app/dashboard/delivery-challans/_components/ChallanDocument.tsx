'use client'

import type { DeliveryChallan } from '@/types/deliveryChallan.types'
import { amountInWords, fmtDateDMY, num, inr, placeOfSupplyText } from './challanConfig'

// Printed Delivery Challan — same layout as the clinic's old Excel challan:
// one bordered box, header, challan details | place of supply, consignee |
// shipped to, 8-column item table, approx value, receiver / authorised signatory.

const B = '1px solid #000'
const cell: React.CSSProperties = { border: B, padding: '4px 6px', verticalAlign: 'middle' }
const th: React.CSSProperties = { ...cell, fontWeight: 700, textAlign: 'center', textDecoration: 'underline', padding: '3px 4px' }
const td: React.CSSProperties = { ...cell, textAlign: 'center' }

function Party({ title, name, address, mobile, state, gstin }: {
  title: string; name?: string | null; address?: string | null; mobile?: string | null; state?: string | null; gstin?: string | null
}) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', minHeight: '128px' }}>
      <div style={{ fontWeight: 700, fontStyle: 'italic', textDecoration: 'underline', marginBottom: '2px' }}>{title}</div>
      <div style={{ fontWeight: 700, fontStyle: 'italic', lineHeight: 1.35, flex: 1 }}>
        <div>{name}</div>
        {address && <div style={{ whiteSpace: 'pre-line' }}>{address}</div>}
        {mobile && <div>Mob:- {mobile}</div>}
      </div>
      <div style={{ marginTop: '10px', lineHeight: 1.35 }}>
        <div style={{ display: 'flex' }}><span style={{ width: '110px' }}>State</span><span>:{state ?? ''}</span></div>
        <div style={{ display: 'flex' }}><span style={{ width: '110px' }}>GSTIN / UIN</span><span>{gstin ? `:${gstin}` : ''}</span></div>
      </div>
    </div>
  )
}

export default function ChallanDocument({ challan }: { challan: DeliveryChallan }) {
  const s = challan.branch?.settings
  const company = (s?.legalName || s?.companyName || 'Limra Speech and Hearing Clinic').toUpperCase()
  const address = s?.address || challan.branch?.address || ''
  const email = s?.email || challan.branch?.email || ''
  const pos = placeOfSupplyText(challan.placeOfSupplyCode)
  const ship = challan.sameAsConsignee
    ? { name: challan.consigneeName, address: challan.consigneeAddress, mobile: challan.consigneeMobile, state: challan.consigneeState, gstin: challan.consigneeGstin }
    : { name: challan.shipName, address: challan.shipAddress, mobile: challan.shipMobile, state: challan.shipState, gstin: challan.shipGstin }
  const fillerHeight = Math.max(30, 130 - Math.max(0, challan.items.length - 1) * 38)

  const detail = (label: string, value?: string | null) =>
    value ? (
      <div style={{ display: 'flex' }}>
        <span style={{ width: '104px', flexShrink: 0 }}>{label}</span>
        <span>: {value}</span>
      </div>
    ) : null

  return (
    <div className="challan-document" style={{ background: '#fff', color: '#000' }}>
      <div className="challan-page" style={{
        width: '210mm', minHeight: '297mm', padding: '12mm 12mm', boxSizing: 'border-box',
        fontFamily: 'Calibri, Carlito, Arial, Helvetica, sans-serif', fontSize: '12.5px', background: '#fff',
      }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', border: B, tableLayout: 'fixed' }}>
          <colgroup>
            <col style={{ width: '6%' }} /><col style={{ width: '25%' }} /><col style={{ width: '11%' }} /><col style={{ width: '9%' }} />
            <col style={{ width: '12%' }} /><col style={{ width: '11%' }} /><col style={{ width: '12%' }} /><col style={{ width: '14%' }} />
          </colgroup>
          <tbody>
            {/* Header */}
            <tr>
              <td colSpan={8} style={{ ...cell, padding: '4px 8px 6px', textAlign: 'center' }}>
                {s?.gstin && <div style={{ textAlign: 'left', fontWeight: 700 }}>GSTIN : {s.gstin}</div>}
                <div style={{ fontWeight: 700, textDecoration: 'underline', marginTop: s?.gstin ? '2px' : 0 }}>DELIVERY CHALLAN</div>
                <div style={{ fontWeight: 700, fontSize: '19px', margin: '2px 0' }}>{company}</div>
                {address && <div style={{ fontSize: '13px', lineHeight: 1.45, padding: '0 40px', whiteSpace: 'pre-line' }}>{address}</div>}
                {email && <div style={{ color: '#1d4ed8', fontSize: '13px' }}>{email}</div>}
              </td>
            </tr>

            {/* Challan details | Place of supply */}
            <tr>
              <td colSpan={4} style={{ ...cell, padding: '14px 6px 4px', verticalAlign: 'top', lineHeight: 1.4 }}>
                {detail('Challan No.', challan.challanNumber)}
                {detail('Date of Challan', fmtDateDMY(challan.date))}
                {detail('Transporter', challan.transporter)}
                {detail('Tracking No.', challan.trackingNumber)}
                {detail('Challan Type', challan.type)}
                {detail('Return By', fmtDateDMY(challan.expectedReturnDate))}
              </td>
              <td colSpan={4} style={{ ...cell, verticalAlign: 'top', padding: '6px 18px' }}>
                {pos && <>Place Of Supply : {pos}</>}
              </td>
            </tr>

            {/* Consignee | Shipped to */}
            <tr>
              <td colSpan={4} style={{ ...cell, verticalAlign: 'top', padding: '12px 6px 0' }}>
                <Party title="CONSIGNEE:" name={challan.consigneeName} address={challan.consigneeAddress}
                  mobile={challan.consigneeMobile} state={challan.consigneeState} gstin={challan.consigneeGstin} />
              </td>
              <td colSpan={4} style={{ ...cell, verticalAlign: 'top', padding: '12px 6px 0' }}>
                <Party title="Shipped To :" {...ship} />
              </td>
            </tr>

            {/* Items */}
            <tr>
              <td style={th}>S.N.</td>
              <td style={th}>Description of Goods</td>
              <td style={th}>HSN CODE</td>
              <td style={th}>Qty.</td>
              <td style={th}>Unit</td>
              <td style={th}>Discount</td>
              <td style={th}>Price</td>
              <td style={th}>Amount (INR)</td>
            </tr>
            {challan.items.map((it, i) => {
              const price = it.quantity ? (it.quantity * it.unitPrice - it.discount) / it.quantity : it.unitPrice
              return (
                <tr key={it.id ?? i} style={{ breakInside: 'avoid' }}>
                  <td style={td}>{i + 1}</td>
                  <td style={{ ...td, fontSize: '13.5px', lineHeight: 1.35, padding: '5px 6px' }}>
                    <div>{it.productName}</div>
                    {it.serialNumbers && <div>{it.serialNumbers}</div>}
                  </td>
                  <td style={td}>{it.hsnCode ?? ''}</td>
                  <td style={td}>{it.quantity}</td>
                  <td style={td}>{num(it.unitPrice)}</td>
                  <td style={td}>{inr(it.discount)}</td>
                  <td style={td}>{num(price)}</td>
                  <td style={td}>{num(it.amount ?? it.quantity * it.unitPrice - it.discount)}</td>
                </tr>
              )
            })}
            <tr><td colSpan={8} style={{ ...cell, height: `${fillerHeight}px` }} /></tr>

            {/* Value */}
            <tr>
              <td colSpan={4} style={{ ...cell, borderRight: 'none', borderBottom: 'none', verticalAlign: 'bottom', padding: '4px 6px 2px' }}>
                <div style={{ fontWeight: 700, fontStyle: 'italic', borderBottom: B, display: 'inline-block', minWidth: '96%', paddingBottom: '1px' }}>
                  Amount:- {amountInWords(challan.totalValue)}
                </div>
              </td>
              <td style={{ ...cell, border: 'none', borderTop: B }} />
              <td colSpan={2} style={{ ...cell, fontWeight: 700, textAlign: 'center', padding: '6px' }}>Approx Value</td>
              <td style={{ ...cell, fontWeight: 700, textAlign: 'center' }}>{inr(challan.totalValue)}</td>
            </tr>

            {/* Remarks | Signatures */}
            <tr>
              <td colSpan={4} rowSpan={2} style={{ ...cell, verticalAlign: 'top', padding: '8px 6px' }}>
                {challan.remarks && (
                  <div style={{ lineHeight: 1.4 }}>
                    <span style={{ fontWeight: 700 }}>Remarks : </span>
                    <span style={{ whiteSpace: 'pre-line' }}>{challan.remarks}</span>
                  </div>
                )}
              </td>
              <td colSpan={4} style={{ ...cell, height: '44px', verticalAlign: 'top', padding: '8px 6px' }}>Receiver&apos;s Signature :</td>
            </tr>
            <tr>
              <td colSpan={4} style={{ ...cell, height: '138px', verticalAlign: 'bottom', textAlign: 'center', padding: '6px 6px 14px' }}>
                {s?.authorizedSignature
                  ? <img src={s.authorizedSignature} alt="signature" style={{ height: '56px', maxWidth: '180px', objectFit: 'contain', display: 'block', margin: '0 auto 4px' }} />
                  : <div style={{ height: '56px' }} />}
                <div style={{ fontWeight: 700, fontSize: '13.5px' }}>Authorised Signatory</div>
                {challan.signatory && <div style={{ fontSize: '11px', marginTop: '1px' }}>{challan.signatory}</div>}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

/** Print CSS: only the challan is printed, on A4 with no browser margins. */
export function ChallanPrintStyles() {
  return (
    <style>{`
      .challan-document .challan-page { box-shadow: 0 1px 3px rgba(0,0,0,.12); }
      @media print {
        @page { size: A4 portrait; margin: 0; }
        html, body { margin: 0 !important; padding: 0 !important; background: white !important; }
        body * { visibility: hidden !important; }
        .challan-document, .challan-document * { visibility: visible !important; }
        .challan-document { position: absolute !important; left: 0 !important; top: 0 !important; margin: 0 !important; }
        .challan-document .challan-page { box-shadow: none !important; margin: 0 !important; }
        * { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
      }
    `}</style>
  )
}
