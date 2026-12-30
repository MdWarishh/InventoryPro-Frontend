import type { Settings } from './settings.types'

export type ChallanStatus = 'DRAFT' | 'IN_TRANSIT' | 'AT_SERVICE_CENTRE' | 'RECEIVED' | 'RETURNED' | 'CANCELLED'

export interface ChallanItem {
  id?: string
  productId?: string | null
  productName: string
  serialNumbers?: string | null
  hsnCode?: string | null
  quantity: number
  unitPrice: number
  discount: number
  amount?: number
}

export interface DeliveryChallan {
  id: string
  challanNumber: string
  date: string
  type: string
  status: ChallanStatus
  branchId: string
  branch?: { id: string; name: string; code?: string | null; address?: string | null; phone?: string | null; email?: string | null; settings?: Settings | null }
  placeOfSupplyCode?: string | null
  transporter?: string | null
  trackingNumber?: string | null
  expectedReturnDate?: string | null
  dealerId?: string | null
  consigneeName: string
  consigneeAddress?: string | null
  consigneeMobile?: string | null
  consigneeState?: string | null
  consigneeGstin?: string | null
  sameAsConsignee: boolean
  shipName?: string | null
  shipAddress?: string | null
  shipMobile?: string | null
  shipState?: string | null
  shipGstin?: string | null
  remarks?: string | null
  signatory?: string | null
  totalQty: number
  totalDiscount: number
  totalValue: number
  statusChangedAt?: string | null
  createdAt: string
  updatedAt: string
  items: ChallanItem[]
  overdue: boolean
  overdueDays: number
}

export interface ChallanPayload {
  challanNumber?: string
  date: string
  type: string
  status: ChallanStatus
  branchId?: string
  placeOfSupplyCode?: string
  transporter?: string
  trackingNumber?: string
  expectedReturnDate?: string
  dealerId?: string | null
  consigneeName: string
  consigneeAddress?: string
  consigneeMobile?: string
  consigneeState?: string
  consigneeGstin?: string
  sameAsConsignee: boolean
  shipName?: string
  shipAddress?: string
  shipMobile?: string
  shipState?: string
  shipGstin?: string
  remarks?: string
  signatory?: string
  items: ChallanItem[]
}

export interface ChallanFilters {
  search?: string
  type?: string
  status?: string
  branchId?: string | null
  from?: string
  to?: string
  page?: number
  limit?: number
  all?: boolean
}

export interface ChallanSummary {
  total: number
  totalValue: number
  cancelled: number
  outCount: number
  outValue: number
  overdue: number
  closed: number
  drafts: number
}

export interface ChallanParty {
  source: 'PAST' | 'DEALER' | 'BRANCH'
  name: string
  address?: string | null
  mobile?: string | null
  state?: string | null
  gstin?: string | null
  dealerId?: string | null
}

export interface ChallanProduct {
  id: string
  name: string
  sku: string
  hsnCode?: string | null
  mrp: number
  sellingPrice: number
  hasSerialNumbers: boolean
  stock: number
}

export interface ChallanSerial {
  id: string
  serialNumber: string
  status: string
}
