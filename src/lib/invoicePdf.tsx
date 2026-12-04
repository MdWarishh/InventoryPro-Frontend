'use client'

import { createRoot } from 'react-dom/client'
import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'
import { getInvoiceById } from '@/services/invoice.service'
import InvoiceDocument from '@/app/dashboard/invoices/_components/InvoiceDocument'

const A4_W_PX = 794 // 210mm @ 96dpi

/**
 * Render the invoice off-screen and export every page as its own A4 PDF page.
 * Uses the same InvoiceDocument pagination as printing, so both always match.
 */
export async function downloadInvoicePDF(invoiceId: string, invoiceNumber: string) {
  if (typeof window === 'undefined') return

  const invoice = await getInvoiceById(invoiceId)

  const container = document.createElement('div')
  container.style.cssText = `position:fixed;left:-10000px;top:0;width:${A4_W_PX}px;background:white;z-index:-9999;`
  document.body.appendChild(container)
  const root = createRoot(container)

  try {
    root.render(<InvoiceDocument invoice={invoice} />)

    // Wait until InvoiceDocument has measured and paginated (max ~5s).
    const started = Date.now()
    await new Promise<void>((resolve) => {
      const tick = () => {
        const doc = container.querySelector('.invoice-document')
        if (doc?.getAttribute('data-invoice-ready') === 'true' || Date.now() - started > 5000) resolve()
        else setTimeout(tick, 50)
      }
      tick()
    })
    // Let images (logo/QR/signature) finish and the final pagination settle.
    const imgs = Array.from(container.querySelectorAll('.invoice-page img')) as HTMLImageElement[]
    await Promise.all(imgs.map(img => (img.complete ? null : new Promise(r => { img.onload = img.onerror = r }))))
    await new Promise(r => setTimeout(r, 150))

    const pages = Array.from(container.querySelectorAll('.invoice-page')) as HTMLElement[]
    if (!pages.length) throw new Error('No invoice pages rendered')

    const pdf = new jsPDF({ unit: 'mm', format: 'a4', orientation: 'portrait' })
    for (let i = 0; i < pages.length; i++) {
      const el = pages[i]
      const canvas = await html2canvas(el, {
        scale: 2,
        useCORS: true,
        logging: false,
        backgroundColor: '#ffffff',
        width: el.offsetWidth,
        height: el.offsetHeight,
        windowWidth: A4_W_PX,
      })
      if (i > 0) pdf.addPage('a4', 'portrait')
      pdf.addImage(canvas.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 210, 297, undefined, 'FAST')
    }
    pdf.save(`${invoiceNumber}.pdf`)
  } finally {
    root.unmount()
    container.remove()
  }
}
