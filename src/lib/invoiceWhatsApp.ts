'use client'

import { getInvoiceById } from '@/services/invoice.service'
import type { Invoice, StockOut } from '@/types/invoices.types'

// One WhatsApp message for every place an invoice is shared (invoice page,
// invoice list, dealer invoices tab), so the text never drifts apart again.

const inr = (n: number) => '₹' + new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2 }).format(n)

/** Serial numbers of one line: sold-from-branch serials, dealer serials, or typed past-stock serials. */
function lineSerials(so: StockOut, invoice: Invoice): string[] {
  const out = new Set<string>()
  so.serialNumbers?.forEach(s => out.add(s.serialNumber))
  if (invoice.dealerId && so.productId) {
    invoice.dealerSerials?.filter(s => s.productId === so.productId).forEach(s => out.add(s.serialNumber))
  }
  so.manualSerialNumbers?.forEach(sn => out.add(sn))
  return [...out]
}

function itemLines(invoice: Invoice): string {
  const blocks = (invoice.stockOuts ?? []).map((so) => {
    const name = so.product?.name ?? so.productName ?? 'Item'
    const lines = [`🎧 Model Name - ${name}${so.quantity > 1 ? ` (Qty: ${so.quantity})` : ''}`]
    if (so.description?.trim()) lines.push(`📝 Description - ${so.description.trim()}`)
    const serials = lineSerials(so, invoice)
    if (serials.length) lines.push(`🔢 Serial No - ${serials.join(', ')}`)
    return lines.join('\n')
  })
  return blocks.length ? blocks.join('\n\n') : '🎧 Model Name - —'
}

export function buildInvoiceWhatsAppMessage(invoice: Invoice): string {
  return `Thank you for visiting Limra Speech & Hearing Clinic. Your invoice has been generated and attached as a PDF.

💳 Payment Received: ${inr(invoice.totalAmount)}
📄 Invoice No: ${invoice.invoiceNumber}
👤 Name - ${invoice.customerName ?? ''}
${itemLines(invoice)}

If you have any questions or need support, feel free to contact us.

📞 Reception: 88026 66786
👩🏼‍💼 Customer Care Delhi Branch : 9990374411
👩🏼‍💼 Customer Care Lucknow Branch : +91 99199 91438
🚑 Emergency Support: 9999-241-243
📧 Email: connect@limrahearingcare.com
🌐 Website: www.limrahearingcare.com

Limra Speech & Hearing Clinic™
Providing Better Hearing, Better Living 💙`
}

export function whatsAppPhone(raw?: string | null): string | null {
  const digits = (raw ?? '').replace(/\D/g, '')
  if (!digits) return null
  return digits.startsWith('91') ? digits : `91${digits}`
}

/**
 * Opens WhatsApp with the invoice message. Accepts a full invoice, or a list row
 * (then the full invoice — descriptions and serials — is loaded first). The tab is
 * opened synchronously so popup blockers allow it, then pointed at WhatsApp.
 */
export async function openInvoiceWhatsApp(inv: Invoice | { id: string; customerPhone?: string | null }) {
  const phone = whatsAppPhone(inv.customerPhone)
  if (!phone) return
  // The invoice page already holds the full invoice (it includes the branch); list rows do not.
  if ('branch' in inv && (inv as Invoice).branch !== undefined) {
    window.open(`https://wa.me/${phone}?text=${encodeURIComponent(buildInvoiceWhatsAppMessage(inv as Invoice))}`, '_blank')
    return
  }
  const tab = window.open('', '_blank')
  try {
    const invoice = await getInvoiceById(inv.id)
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(buildInvoiceWhatsAppMessage(invoice))}`
    if (tab) tab.location.href = url
    else window.open(url, '_blank')
  } catch {
    tab?.close()
    alert('Could not load the invoice for WhatsApp. Please try again.')
  }
}
