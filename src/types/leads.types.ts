// A stage key (defaults: NEW, CONTACTED, FOLLOW_UP, TEST_BOOKED, TRIAL, CONVERTED, LOST; admins can add more)
export type LeadStage = string

export type StageType = 'OPEN' | 'WON' | 'LOST'

export interface StageDef {
  id: string
  key: string
  name: string
  color: string
  type: StageType
  position: number
  leadCount?: number
}

export interface LeadUserRef { id: string; name: string }

export interface Lead {
  id: string
  name: string
  mobile: string
  altMobile: string | null
  gender: string | null
  age: number | null
  city: string | null
  address: string | null
  source: string | null
  interest: string | null
  referredBy: string | null
  budget: number | null
  notes: string | null
  stage: LeadStage
  position: number
  lostReason: string | null
  followUpDate: string | null
  convertedAt: string | null
  branchId: string | null
  assignedToId: string | null
  createdAt: string
  updatedAt: string
  assignedTo: LeadUserRef | null
  createdBy: LeadUserRef | null
  branch: { id: string; name: string } | null
}

export interface LeadActivity {
  id: string
  type: 'CREATED' | 'UPDATED' | 'STAGE_CHANGE' | 'NOTE' | 'CALL' | 'WHATSAPP' | 'VISIT'
  message: string | null
  fromStage: LeadStage | null
  toStage: LeadStage | null
  createdAt: string
  user: LeadUserRef | null
}

export interface LeadDetail extends Lead { activities: LeadActivity[] }

export interface LeadPayload {
  name?: string
  mobile?: string
  altMobile?: string
  gender?: string
  age?: number | string
  city?: string
  address?: string
  source?: string
  interest?: string
  referredBy?: string
  budget?: number | string
  notes?: string
  stage?: LeadStage
  lostReason?: string
  followUpDate?: string
  assignedToId?: string
  branchId?: string
}

export interface LeadFilters {
  search?: string
  stage?: LeadStage | ''
  source?: string
  interest?: string
  assignedToId?: string
  followUp?: '' | 'today' | 'overdue' | 'upcoming'
  from?: string
  to?: string
  branchId?: string
  page?: number
  limit?: number
  all?: boolean
}

export interface LeadBoardColumn { stage: LeadStage; count: number; leads: Lead[] }

export interface LeadStats {
  total: number
  open: number
  stageCounts: Record<string, number>
  todayFollowUps: number
  overdue: number
  newThisMonth: number
  convertedThisMonth: number
  conversionRate: number
}

export interface ImportRow {
  __row: number
  name?: string
  mobile?: string
  altMobile?: string
  gender?: string
  age?: string
  city?: string
  address?: string
  source?: string
  interest?: string
  referredBy?: string
  budget?: string
  stage?: string
  followUpDate?: string
  assignedTo?: string
  notes?: string
}

export interface ImportResult {
  dryRun: boolean
  total: number
  willImport: number
  created: number
  skipped: { row: number; name: string; mobile: string; reason: string }[]
}
