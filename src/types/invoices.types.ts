export interface StockOut {
  id: string
  productId: string | null        // ✅ null allow karo
  productName?: string | null 
  description?: string | null    // 👈 NEW
  mrp?: number | null   
  quantity: number
  sellingPrice: number
  gstRate?: number
  lineOrder?: number
  purchasePrice?: number | null      // cost snapshot at sale time (admins only)
   manualSerialNumbers?: string[]                        
  manualConsumption?: { histId: string; sn: string }[]
  product: {
    name: string
    gstRate?: number
    category?: { name: string } | null
  } | null                        // ✅ optional banaya
  serialNumbers: { id: string; serialNumber: string }[]
}

export interface BranchSettings {
  companyName?: string
  logo?: string
  address?: string
  phone?: string
  email?: string
  website?: string
  gstin?: string
  legalName?: string
  state?: string
  stateCode?: string
  primaryColor?: string
  footerColor?: string
  currencySymbol?: string
  fontFamily?: string
  invoiceFooter?: string
  invoiceTerms?: string
  placeOfSupply?: string
  placeOfSupplyCode?: string
  dueDateTerms?: string
  footerServices?: string
  bankAccountHolder?: string
  bankAccountNumber?: string
  bankIFSC?: string
  bankBranch?: string
  qrCodeImage?: string
  authorizedSignature?: string
}

export interface Label {
  id: string
  name: string
  color: string
  branchId?: string | null
  isActive?: boolean
}

export type InvoiceType = 'TAX_INVOICE' | 'BILL_OF_SUPPLY'
export type InvoiceStatus = 'PAID' | 'DUE' | 'DRAFT'

export interface Invoice {
  id: string
  invoiceType?: InvoiceType
  status?: InvoiceStatus
  paidAt?: string | null
  invoiceNumber: string
  branchId: string
  date: string
  dueDate?: string | null
  createdAt: string
  customerName: string
  customerPhone?: string
  customerEmail?: string
  customerAddress?: string
  customerGST?: string
  placeOfSupply?: string | null
  placeOfSupplyCode?: string | null
  subtotal: number
  gstAmount: number
  discount: number
  totalAmount: number
  notes?: string
  terms?: string
  paymentMode?: string
  stockOuts: StockOut[]
  dealerId?: string
  label?: Label | null   
  dealerSerials?: {
    id: string
    serialNumber: string
    productId: string | null
    historicalStockId: string | null
  }[]
  dealer?: {
    id: string
    name: string
    phone?: string
    email?: string
    address?: string
    city?: string
    state?: string
    gstNumber?: string
  }
  branch?: {
    id: string
    name: string
    settings?: BranchSettings
  }
}

export interface PaginatedInvoices {
  invoices: Invoice[]
  pagination: {
    total: number
    page: number
    limit: number
    pages: number
  }
}

// ── Invoice Item — normal + dealer manual products dono support karta hai ──
export interface CreateInvoiceItem {
  productId: string | null   
  productName?: string  
   description?: string          
  mrp?: number  
  quantity: number
  sellingPrice: number
  gstRate?: number           
  serialNumberIds?: string[]   
}

export interface CreateInvoicePayload {
  branchId: string
  invoiceType?: InvoiceType
  status?: InvoiceStatus
  customerName: string
  customerPhone?: string
  customerEmail?: string
  customerAddress?: string
  customerGST?: string
  date?: string
  dueDate?: string
  clientRequestId?: string
  discount?: number
  notes?: string
  terms?: string
  paymentMode?: string
  dealerId?: string           
  labelId?: string  
  isDealerInvoice?: boolean
   invoiceNumber?: string
  // GST state code for "Place of Supply"; '' = use the branch default.
  placeOfSupplyCode?: string
  items: CreateInvoiceItem[]
}