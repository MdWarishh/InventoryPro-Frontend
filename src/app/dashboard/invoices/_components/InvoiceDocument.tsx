'use client'

import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import type { Invoice, StockOut } from '@/types/invoices.types'

// ── Helpers ──────────────────────────────────────────────────────────────────
const ones = ['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine',
  'Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen']
const tens = ['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety']

function n2w(n: number): string {
  if (n === 0) return 'Zero'
  if (n < 20)  return ones[n]
  if (n < 100) return tens[Math.floor(n/10)] + (n%10 ? ' ' + ones[n%10] : '')
  if (n < 1000) return ones[Math.floor(n/100)] + ' Hundred' + (n%100 ? ' ' + n2w(n%100) : '')
  if (n < 100000) return n2w(Math.floor(n/1000)) + ' Thousand' + (n%1000 ? ' ' + n2w(n%1000) : '')
  if (n < 10000000) return n2w(Math.floor(n/100000)) + ' Lakh' + (n%100000 ? ' ' + n2w(n%100000) : '')
  return n2w(Math.floor(n/10000000)) + ' Crore' + (n%10000000 ? ' ' + n2w(n%10000000) : '')
}
function amountWords(amount: number): string {
  const r = Math.floor(amount)
  const p = Math.round((amount - r) * 100)
  return 'Indian Rupee ' + n2w(r) + (p > 0 ? ' and ' + n2w(p) + ' Paise' : '') + ' Only'
}

const inr = (n: number) =>
  new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2 }).format(n)
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
// Due dates are stored as date-only values (UTC midnight) → format in UTC so the
// calendar day never shifts with the viewer's timezone.
const fmtDateOnly = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' })

const BD = '1px solid #000'
const ID = '1px solid #000'
const SAFETY_PX = 6 // rounding / sub-pixel safety per page
const CONT_NOTE_PX = 26 // "Continued on next page…" line on non-final pages

function splitFooterLines(text: string | undefined): string[] {
  if (!text) return []
  const byNewline = text.split('\n').map(x => x.trim()).filter(Boolean)
  if (byNewline.length > 1) return byNewline
  const byPipe = text.split('|').map(x => x.trim()).filter(Boolean)
  if (byPipe.length > 1) return byPipe
  const byNumber = text.split(/(?=\d+\.\s)/).map(x => x.trim()).filter(Boolean)
  if (byNumber.length > 1) return byNumber
  return text.trim() ? [text.trim()] : []
}

// Dealer-invoice serials are linked via dealerInvoiceId (not stockOutId).
function getDisplaySerials(so: StockOut, invoice: Invoice): string[] {
  if (so.serialNumbers?.length) return so.serialNumbers.map(sn => sn.serialNumber)
  if (invoice.dealerId && invoice.dealerSerials?.length && so.productId) {
    return invoice.dealerSerials.filter(s => s.productId === so.productId).map(s => s.serialNumber)
  }
  return []
}

// ── Pagination ───────────────────────────────────────────────────────────────
interface Heights {
  page: number; topPad: number; header: number; meta: number; customer: number
  cont: number; thead: number; totals: number; footer: number; rows: number[]
}

/** Greedy row packing. Returns row-index chunks, one per page. Totals always on the last page. */
export function paginateRows(h: Heights): number[][] {
  const frame = h.page - h.topPad - h.footer - 2 /* box borders */ - SAFETY_PX - CONT_NOTE_PX
  const firstAvail = frame - h.header - h.meta - h.customer - h.thead
  const contAvail = frame - h.cont - h.thead
  const pages: number[][] = [[]]
  let used = 0
  let avail = firstAvail
  h.rows.forEach((rh, i) => {
    const page = pages[pages.length - 1]
    if (page.length > 0 && used + rh > avail) {
      pages.push([])
      used = 0
      avail = contAvail
    }
    pages[pages.length - 1].push(i)
    used += rh
  })
  // Totals must fit under the rows of the last page; otherwise carry the last
  // row over so totals never sit alone without the table, nor get clipped.
  // The last page shows no "continued" note, so it gets that space back.
  const lastAvail = (pages.length === 1 ? firstAvail : contAvail) + CONT_NOTE_PX
  const last = pages[pages.length - 1]
  const lastUsed = last.reduce((s, i) => s + h.rows[i], 0)
  if (lastUsed + h.totals > lastAvail) {
    if (last.length > 1) {
      const moved = last.pop() as number
      pages.push([moved])
    } else {
      pages.push([])
    }
  }
  return pages
}

// ── Building blocks (shared by the measuring pass and the real pages) ────────
function Header({ invoice }: { invoice: Invoice }) {
  const s = invoice.branch?.settings
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '14px', padding: '12px 16px 10px', borderBottom: ID }}>
      <div style={{ width: '90px', height: '90px', flexShrink: 0 }}>
        {s?.logo
          ? <img src={s.logo} alt="logo" style={{ width: '90px', height: '90px', objectFit: 'contain' }} />
          : <div style={{ width: '90px', height: '90px', background: '#f0f0f0', borderRadius: '50%', display: 'flex',
              alignItems: 'center', justifyContent: 'center', fontSize: '9px', color: '#999' }}>LOGO</div>}
      </div>
      <div style={{ flex: 1, lineHeight: 1.55 }}>
        <div style={{ fontWeight: 700, fontSize: '14px', marginBottom: '2px' }}>
          {s?.companyName ?? invoice.branch?.name ?? 'Company Name'}
        </div>
        {s?.address && s.address.split('\n').map((line, i) => <div key={i} style={{ color: '#333' }}>{line}</div>)}
        {s?.state   && <div style={{ color: '#333' }}>{s.state}</div>}
        {s?.gstin   && <div style={{ color: '#333' }}>GSTIN {s.gstin}</div>}
        {s?.phone   && <div style={{ color: '#333' }}>{s.phone}</div>}
        {s?.email   && <div style={{ color: '#333' }}>{s.email}</div>}
        {s?.website && <div style={{ color: '#333' }}>{s.website}</div>}
      </div>
      <div style={{ flexShrink: 0, alignSelf: 'flex-end', paddingBottom: '6px' }}>
        <span style={{ fontSize: '26px', fontWeight: 800, letterSpacing: '0.5px', color: '#111' }}>TAX INVOICE</span>
      </div>
    </div>
  )
}

function Meta({ invoice }: { invoice: Invoice }) {
  const s = invoice.branch?.settings
  const invoiceDate = fmtDate(invoice.date)
  const dueDate = invoice.dueDate ? fmtDateOnly(invoice.dueDate) : invoiceDate
  const terms = invoice.dueDate && dueDate !== invoiceDate ? `Due by ${dueDate}` : (s?.dueDateTerms ?? 'Due on Receipt')
  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', borderBottom: ID, fontSize: '11px' }}>
      <div style={{ padding: '8px 16px', borderRight: ID, display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: '8px', rowGap: '2px', alignContent: 'start' }}>
        <span style={{ color: '#555' }}>#</span>
        <span style={{ fontWeight: 700 }}>: {invoice.invoiceNumber}</span>
        <span style={{ color: '#555' }}>Invoice Date</span>
        <span style={{ fontWeight: 700 }}>: {invoiceDate}</span>
        <span style={{ color: '#555' }}>Terms</span>
        <span style={{ fontWeight: 700 }}>: {terms}</span>
        <span style={{ color: '#555' }}>Due Date</span>
        <span style={{ fontWeight: 700 }}>: {dueDate}</span>
      </div>
      <div style={{ padding: '8px 16px', display: 'grid', gridTemplateColumns: 'auto 1fr', columnGap: '8px', rowGap: '2px', alignContent: 'start' }}>
        <span style={{ color: '#555' }}>Place Of Supply</span>
        <span style={{ fontWeight: 700 }}>
          : {s?.placeOfSupply ?? ''}{s?.placeOfSupplyCode ? ` (${s.placeOfSupplyCode})` : ''}
        </span>
      </div>
    </div>
  )
}

function Customer({ invoice }: { invoice: Invoice }) {
  return (
    <div style={{ padding: '8px 16px', borderBottom: ID, fontSize: '11px', lineHeight: 1.55 }}>
      {invoice.customerName    && <div style={{ fontWeight: 700 }}>{invoice.customerName}</div>}
      {invoice.customerAddress && <div style={{ color: '#333' }}>{invoice.customerAddress}</div>}
      {invoice.customerGST     && <div style={{ color: '#333' }}>GSTIN: {invoice.customerGST}</div>}
      {invoice.customerPhone   && <div style={{ color: '#333' }}>Ph: {invoice.customerPhone}</div>}
    </div>
  )
}

/** Compact header for pages 2+ — keeps the invoice identifiable on every sheet. */
function ContinuationHeader({ invoice, page, total }: { invoice: Invoice; page?: number; total?: number }) {
  const s = invoice.branch?.settings
  return (
    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 16px', borderBottom: ID, fontSize: '11px' }}>
      <span style={{ fontWeight: 700 }}>{s?.companyName ?? invoice.branch?.name ?? ''}</span>
      <span>
        <span style={{ color: '#555' }}>Invoice # </span><strong>{invoice.invoiceNumber}</strong>
        <span style={{ color: '#555' }}> · {fmtDate(invoice.date)}</span>
        {page && total ? <span style={{ color: '#555' }}> · (continued) Page {page} of {total}</span> : null}
      </span>
    </div>
  )
}

const TH: React.CSSProperties = { padding: '6px 10px', fontWeight: 700 }
function TableHead() {
  return (
    <thead>
      <tr style={{ background: '#f5f5f5', borderBottom: ID }}>
        <th style={{ ...TH, textAlign: 'left',   width: '6%',  borderRight: ID }}>SNO.</th>
        <th style={{ ...TH, textAlign: 'left',                 borderRight: ID }}>Item Name &amp; Description</th>
        <th style={{ ...TH, textAlign: 'center', width: '12%', borderRight: ID }}>MRP</th>
        <th style={{ ...TH, textAlign: 'center', width: '9%',  borderRight: ID }}>Qty</th>
        <th style={{ ...TH, textAlign: 'right',  width: '14%', borderRight: ID }}>Rate</th>
        <th style={{ ...TH, textAlign: 'right',  width: '14%' }}>Amount</th>
      </tr>
    </thead>
  )
}

function ItemRow({ so, index, invoice }: { so: StockOut; index: number; invoice: Invoice }) {
  const amount  = so.sellingPrice * so.quantity
  const serials = getDisplaySerials(so, invoice).join(' / ')
  return (
    <tr data-measure-row style={{ borderBottom: '1px solid #000', breakInside: 'avoid', pageBreakInside: 'avoid' }}>
      <td style={{ padding: '7px 10px', verticalAlign: 'top', color: '#555', borderRight: ID }}>{index + 1}</td>
      <td style={{ padding: '7px 10px', verticalAlign: 'top', borderRight: ID, wordBreak: 'break-word' }}>
        <div style={{ fontWeight: 500 }}>
          {so.product?.name ?? so.productName ?? ''}
          {serials && <span style={{ fontWeight: 400, color: '#666', fontSize: '10px' }}> ({serials})</span>}
        </div>
        {so.description && <div style={{ color: '#666', fontSize: '10px', marginTop: '2px' }}>{so.description}</div>}
      </td>
      <td style={{ padding: '7px 10px', textAlign: 'center', verticalAlign: 'top', borderRight: ID, color: '#555' }}>
        {so.mrp != null && so.mrp > 0 ? inr(so.mrp) : '—'}
      </td>
      <td style={{ padding: '7px 10px', textAlign: 'center', verticalAlign: 'top', borderRight: ID }}>
        {so.quantity}.00<br /><span style={{ color: '#888', fontSize: '9px' }}>pcs</span>
      </td>
      <td style={{ padding: '7px 10px', textAlign: 'right', verticalAlign: 'top', borderRight: ID }}>{inr(so.sellingPrice)}</td>
      <td style={{ padding: '7px 10px', textAlign: 'right', verticalAlign: 'top', fontWeight: 500 }}>{inr(amount)}</td>
    </tr>
  )
}

function PadRow() {
  return (
    <tr style={{ borderBottom: '1px solid #000' }}>
      <td style={{ padding: '12px 10px', borderRight: ID }}>&nbsp;</td>
      <td style={{ borderRight: ID }} /><td style={{ borderRight: ID }} />
      <td style={{ borderRight: ID }} /><td style={{ borderRight: ID }} /><td />
    </tr>
  )
}

function Totals({ invoice }: { invoice: Invoice }) {
  const s = invoice.branch?.settings
  const subtotal    = invoice.subtotal ?? invoice.stockOuts.reduce((sum, so) => sum + so.sellingPrice * so.quantity, 0)
  const totalAmount = invoice.totalAmount
  const discount    = invoice.discount ?? 0
  const gstAmount   = totalAmount - subtotal + discount
  const line = { display: 'grid', gridTemplateColumns: '1fr auto', borderBottom: '1px solid #000' } as const
  return (
    <div style={{ breakInside: 'avoid', pageBreakInside: 'avoid' }}>
      {/* WORDS + TOTALS */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 220px', borderTop: ID, fontSize: '11px' }}>
        <div style={{ padding: '8px 16px', borderRight: ID }}>
          <div style={{ color: '#555', marginBottom: '3px' }}>Total In Words</div>
          <div style={{ fontStyle: 'italic', fontWeight: 700, fontSize: '12px' }}>{amountWords(invoice.totalAmount)}</div>
        </div>
        <div>
          <div style={line}>
            <div style={{ padding: '4px 10px', color: '#555' }}>Sub Total</div>
            <div style={{ padding: '4px 12px', textAlign: 'right', color: '#333' }}>{inr(subtotal)}</div>
          </div>
          {gstAmount > 0.004 && (
            <div style={line}>
              <div style={{ padding: '4px 10px', color: '#555' }}>GST</div>
              <div style={{ padding: '4px 12px', textAlign: 'right', color: '#333' }}>{inr(gstAmount)}</div>
            </div>
          )}
          {discount > 0 && (
            <div style={line}>
              <div style={{ padding: '4px 10px', color: '#555' }}>Discount</div>
              <div style={{ padding: '4px 12px', textAlign: 'right', color: '#dc2626' }}>(-) {inr(discount)}</div>
            </div>
          )}
          <div style={{ ...line, fontWeight: 700 }}>
            <div style={{ padding: '4px 10px', color: '#111' }}>Total</div>
            <div style={{ padding: '4px 12px', textAlign: 'right', color: '#111' }}>{inr(totalAmount)}</div>
          </div>
          <div style={line}>
            <div style={{ padding: '4px 10px', color: '#555' }}>Paid Via</div>
            <div style={{ padding: '4px 12px', textAlign: 'right', color: '#111', fontWeight: 600 }}>{invoice.paymentMode ?? 'Cash'}</div>
          </div>
        </div>
      </div>

      {/* THANKS + BANK + SIGNATURE */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', borderTop: ID, fontSize: '11px' }}>
        <div style={{ padding: '10px 16px', borderRight: ID }}>
          <div style={{ color: '#555', marginBottom: '8px' }}>Thanks for Choosing Us.</div>
          {s?.bankAccountNumber && (
            <>
              <div style={{ fontWeight: 700, fontSize: '12px', marginBottom: '4px' }}>
                Company&apos;s Bank Details A/c:- {s.companyName ?? invoice.branch?.name}
              </div>
              {s.bankAccountHolder && <div>Account Holder: <strong>{s.bankAccountHolder}</strong></div>}
              {s.bankAccountNumber && <div>Account Number: <strong>{s.bankAccountNumber}</strong></div>}
              {s.bankIFSC          && <div>IFSC: <strong>{s.bankIFSC}</strong></div>}
              {s.bankBranch        && <div>Branch: {s.bankBranch}</div>}
            </>
          )}
        </div>
        <div style={{ width: '160px', padding: '10px 16px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end' }}>
          {s?.authorizedSignature
            ? <img src={s.authorizedSignature} alt="sig" style={{ height: '52px', objectFit: 'contain', marginBottom: '4px' }} />
            : <div style={{ height: '52px', marginBottom: '4px' }} />}
          <div style={{ color: '#555', fontSize: '10px' }}>Authorized Signature</div>
        </div>
      </div>

      {/* TERMS + QR */}
      {(s?.invoiceTerms || invoice.notes || s?.qrCodeImage) && (
        <div style={{ padding: '8px 16px 12px', borderTop: ID, fontSize: '10px', color: '#444' }}>
          {(s?.invoiceTerms || invoice.notes) && (
            <div style={{ marginBottom: s?.qrCodeImage ? '10px' : 0 }}>
              <div style={{ fontWeight: 600, fontSize: '11px', marginBottom: '3px' }}>Terms &amp; Conditions</div>
              {s?.invoiceTerms && <div style={{ whiteSpace: 'pre-line', lineHeight: 1.65 }}>{s.invoiceTerms}</div>}
              {invoice.notes && <div style={{ marginTop: '4px' }}>{invoice.notes}</div>}
            </div>
          )}
          {s?.qrCodeImage && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <img src={s.qrCodeImage} alt="QR" style={{ width: '72px', height: '72px', objectFit: 'contain' }} />
              <span style={{ color: '#666' }}>Scan the QR code for Online Payments</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function Footer({ invoice, page, total }: { invoice: Invoice; page?: number; total?: number }) {
  const s = invoice.branch?.settings
  const footerColor = s?.footerColor ?? s?.primaryColor ?? '#1a5c4a'
  const leftLines  = splitFooterLines(s?.invoiceFooter)
  const rightLines = splitFooterLines(s?.footerServices)
  return (
    <div style={{ flexShrink: 0 }}>
      {/* Explicit line-height + room: html2canvas places text a few px lower than the
          browser does, which pushed "Page X of Y" under the footer band in the PDF. */}
      <div style={{ height: '18px', boxSizing: 'border-box', fontSize: '9px', lineHeight: '12px', color: '#666', textAlign: 'right', paddingTop: '3px' }}>
        {total && total > 1 ? `Page ${page} of ${total}` : ' '}
      </div>
      <div
        className="invoice-footer"
        style={{
          background: footerColor, color: '#fff', padding: '10px 20px', display: 'grid',
          gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', gap: '12px', fontSize: '11px', fontWeight: 700,
          marginLeft: '-10mm', marginRight: '-10mm', marginBottom: '10mm',
        }}
      >
        <div style={{ borderLeft: '3px solid rgba(255,255,255,0.7)', paddingLeft: '10px', display: 'flex', flexDirection: 'column', gap: '3px' }}>
          {leftLines.map((line, i) => <span key={i} style={{ fontWeight: 700, fontSize: '11px', lineHeight: 1.4 }}>{line}</span>)}
        </div>
        <div style={{ width: '68px', height: '68px', borderRadius: '50%', overflow: 'hidden', border: '2px solid rgba(255,255,255,0.7)',
          background: 'rgba(255,255,255,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {s?.logo && <img src={s.logo} alt="logo" style={{ width: '64px', height: '64px', objectFit: 'contain', borderRadius: '50%' }} />}
        </div>
        <div style={{ borderRight: '3px solid rgba(255,255,255,0.7)', paddingRight: '10px', display: 'flex', flexDirection: 'column', gap: '3px', alignItems: 'flex-end' }}>
          {rightLines.map((line, i) => <span key={i} style={{ fontWeight: 700, fontSize: '11px', lineHeight: 1.4 }}>{line}</span>)}
        </div>
      </div>
    </div>
  )
}

// ── Document ─────────────────────────────────────────────────────────────────
interface Props { invoice: Invoice }

const pageStyle = (fontFamily?: string): React.CSSProperties => ({
  width: '210mm',
  height: '297mm',
  background: '#fff',
  fontFamily: fontFamily ? `${fontFamily}, Arial, sans-serif` : 'Arial, sans-serif',
  fontSize: '11px',
  color: '#111',
  display: 'flex',
  flexDirection: 'column',
  boxSizing: 'border-box',
  padding: '10mm 10mm 0 10mm',
  overflow: 'hidden',
  position: 'relative',
})

export default function InvoiceDocument({ invoice }: Props) {
  const s = invoice.branch?.settings
  const rows = invoice.stockOuts
  const measureRef = useRef<HTMLDivElement>(null)
  const [pages, setPages] = useState<number[][]>(() => [rows.map((_, i) => i)])
  const [ready, setReady] = useState(false)

  const measure = useCallback(() => {
    const root = measureRef.current
    if (!root) return
    const q = (sel: string) => (root.querySelector(sel) as HTMLElement | null)?.getBoundingClientRect().height ?? 0
    const rowEls = Array.from(root.querySelectorAll('[data-measure-row]')) as HTMLElement[]
    const h: Heights = {
      page: q('[data-m="page"]'),
      topPad: q('[data-m="toppad"]'),
      header: q('[data-m="header"]'),
      meta: q('[data-m="meta"]'),
      customer: q('[data-m="customer"]'),
      cont: q('[data-m="cont"]'),
      thead: q('[data-m="thead"]'),
      totals: q('[data-m="totals"]'),
      footer: q('[data-m="footer"]'),
      rows: rowEls.map(el => el.getBoundingClientRect().height),
    }
    if (!h.page) return
    setPages(paginateRows(h))
    setReady(true)
  }, [])

  useLayoutEffect(() => {
    measure()
    // Web fonts / images can change line heights after first paint → re-measure.
    let cancelled = false
    const fonts = (document as any).fonts
    fonts?.ready?.then(() => { if (!cancelled) measure() })
    const imgs = Array.from(measureRef.current?.querySelectorAll('img') ?? []) as HTMLImageElement[]
    imgs.forEach(img => { if (!img.complete) img.addEventListener('load', measure, { once: true }) })
    return () => { cancelled = true }
  }, [invoice, measure])

  const totalPages = pages.length
  const padRows = rows.length < 3 ? 3 - rows.length : 0

  return (
    <div className="invoice-document" data-invoice-ready={ready ? 'true' : 'false'} style={{ position: 'relative' }}>
      {/* ── Measuring pass (never visible, never printed) ── */}
      <div ref={measureRef} className="invoice-measure" aria-hidden="true"
        style={{ position: 'absolute', left: 0, top: 0, visibility: 'hidden', pointerEvents: 'none', zIndex: -1 }}>
        <div data-m="page" style={{ ...pageStyle(s?.fontFamily), height: '297mm' }}>
          <div data-m="toppad" style={{ height: '10mm' }} />
          <div style={{ border: BD }}>
            <div data-m="header"><Header invoice={invoice} /></div>
            <div data-m="meta"><Meta invoice={invoice} /></div>
            <div data-m="customer"><Customer invoice={invoice} /></div>
            <div data-m="cont"><ContinuationHeader invoice={invoice} page={99} total={99} /></div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
              <TableHead />
              <tbody>{rows.map((so, i) => <ItemRow key={so.id} so={so} index={i} invoice={invoice} />)}</tbody>
            </table>
            <table data-m="thead" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}><TableHead /></table>
            <div data-m="totals"><Totals invoice={invoice} /></div>
          </div>
          <div data-m="footer"><Footer invoice={invoice} page={99} total={99} /></div>
        </div>
      </div>

      {/* ── Real pages ── */}
      {pages.map((chunk, p) => {
        const isFirst = p === 0
        const isLast = p === totalPages - 1
        return (
          <div key={p} className="invoice-page" id={isFirst ? 'invoice-root' : undefined} style={pageStyle(s?.fontFamily)}>
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', border: BD, minHeight: 0 }}>
              {isFirst ? (
                <>
                  <Header invoice={invoice} />
                  <Meta invoice={invoice} />
                  <Customer invoice={invoice} />
                </>
              ) : (
                <ContinuationHeader invoice={invoice} page={p + 1} total={totalPages} />
              )}

              <div style={{ flex: 1 }}>
                {chunk.length > 0 && (
                  <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px' }}>
                    <TableHead />
                    <tbody>
                      {chunk.map(i => <ItemRow key={rows[i].id} so={rows[i]} index={i} invoice={invoice} />)}
                      {isLast && totalPages === 1 && Array.from({ length: padRows }).map((_, i) => <PadRow key={`pad-${i}`} />)}
                    </tbody>
                  </table>
                )}
                {!isLast && (
                  <div style={{ padding: '6px 16px', fontSize: '10px', color: '#666', textAlign: 'right' }}>Continued on next page…</div>
                )}
              </div>

              {isLast && <Totals invoice={invoice} />}
            </div>
            <Footer invoice={invoice} page={p + 1} total={totalPages} />
          </div>
        )
      })}
    </div>
  )
}
