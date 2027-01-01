export type UserRole = 'SUPER_ADMIN' | 'BRANCH_ADMIN' | 'STAFF'

export type ModuleKey =
  | 'DASHBOARD' | 'USERS' | 'STOCK' | 'MEETINGS' | 'REPORTS'
  | 'BRANCHES' | 'NOTIFICATIONS' | 'PRODUCTS' | 'CATEGORIES'
  | 'DEALERS' | 'SETTINGS' | 'SALES' | 'STOCK_TRANSFER'
  | 'EXPENSES' | 'ATTENDANCE' | 'TASKS'
  | 'INVOICES' | 'LEADS' | 'DELIVERY_CHALLANS'
  | 'THERAPY_SESSIONS' | 'CHILDREN' | 'THERAPISTS' | 'THERAPY_PACKAGES' | 'PAYROLL' | 'THERAPY_SETTINGS'

export interface Permission {
  module: ModuleKey
  canView: boolean
  canCreate: boolean
  canEdit: boolean
  canDelete: boolean
}

export interface UserBranch {
  id: string
  name: string
}

export interface User {
  id: string
  name: string
  email: string
  role: UserRole
  branchId: string | null
  branch: UserBranch | null
  isActive: boolean
  createdAt: string
  permissions: Permission[]
}

export interface CreateUserPayload {
  name: string
  email: string
  password: string
  role: UserRole
  branchId?: string | null
  permissions?: Permission[]
}

export interface UpdateUserPayload {
  name?: string
  role?: UserRole
  branchId?: string | null
  isActive?: boolean
  permissions?: Permission[]
}

export interface ResetPasswordPayload {
  newPassword: string
}

export interface UsersResponse {
  users: User[]
  pagination: {
    total: number
    page: number
    limit: number
    pages: number
  }
}

export interface UserFilters {
  page?: number
  limit?: number
  search?: string
  branchId?: string
  role?: UserRole
}

export const ALL_MODULES: { key: ModuleKey; label: string; icon: string; group: string }[] = [
  { key: 'DASHBOARD',      label: 'Dashboard',       icon: '▦',  group: 'Core' },
  { key: 'USERS',          label: 'Users',            icon: '◉',  group: 'Core' },
  { key: 'BRANCHES',       label: 'Branches',         icon: '⬡',  group: 'Core' },
  { key: 'SETTINGS',       label: 'Settings',         icon: '⚙',  group: 'Core' },
  { key: 'PRODUCTS',       label: 'Products',         icon: '▣',  group: 'Catalog' },
  { key: 'CATEGORIES',     label: 'Categories',       icon: '◈',  group: 'Catalog' },
  { key: 'DEALERS',        label: 'Dealers',          icon: '◎',  group: 'Catalog' },
  { key: 'STOCK',          label: 'Stock',            icon: '▤',  group: 'Operations' },
  { key: 'STOCK_TRANSFER', label: 'Stock Transfer',   icon: '⇄',  group: 'Operations' },
  { key: 'SALES',          label: 'Sales',            icon: '◆',  group: 'Operations' },
  { key: 'EXPENSES',       label: 'Expenses',         icon: '₹',  group: 'Operations' },  // ← ADD
  { key: 'ATTENDANCE',     label: 'Attendance',       icon: '◷',  group: 'Operations' },  // ← ADD
  { key: 'INVOICES',          label: 'Invoices',          icon: '▧', group: 'Billing' },
  { key: 'DELIVERY_CHALLANS', label: 'Delivery Challans', icon: '⇢', group: 'Billing' },
  { key: 'LEADS',             label: 'Leads',             icon: '◎', group: 'Billing' },
  { key: 'THERAPY_SESSIONS',  label: "Today's Sessions",  icon: '◴', group: 'Therapy' },
  { key: 'CHILDREN',          label: 'Children',          icon: '☺', group: 'Therapy' },
  { key: 'THERAPISTS',        label: 'Therapists',        icon: '✚', group: 'Therapy' },
  { key: 'THERAPY_PACKAGES',  label: 'Packages & Payments', icon: '▣', group: 'Therapy' },
  { key: 'PAYROLL',           label: 'Staff Salary',      icon: '₹', group: 'Therapy' },
  { key: 'THERAPY_SETTINGS',  label: 'Therapy Settings',  icon: '⚙', group: 'Therapy' },
  { key: 'TASKS',          label: 'Tasks',            icon: '✓',  group: 'Other' },
  { key: 'MEETINGS',       label: 'Meetings',         icon: '▷',  group: 'Other' },
  { key: 'NOTIFICATIONS',  label: 'Notifications',    icon: '◐',  group: 'Other' },
  { key: 'REPORTS',        label: 'Reports',          icon: '▨',  group: 'Other' },
]

// Invoices, Leads and Delivery Challans were open to every user before they had
// a permission. A user with no saved row for them keeps that old access (same
// rule as the backend), and their rows are always saved, even when all off.
export const PAGE_MODULES: ModuleKey[] = ['INVOICES', 'LEADS', 'DELIVERY_CHALLANS']
export const LEGACY_PAGE_ACCESS: Partial<Record<ModuleKey, Omit<Permission, 'module'>>> = {
  INVOICES:          { canView: true, canCreate: true, canEdit: false, canDelete: false },
  LEADS:             { canView: true, canCreate: true, canEdit: true,  canDelete: false },
  DELIVERY_CHALLANS: { canView: true, canCreate: true, canEdit: true,  canDelete: false },
}
export const permissionsToSave = (perms: Permission[]) =>
  perms.filter(p => PAGE_MODULES.includes(p.module) || p.canView || p.canCreate || p.canEdit || p.canDelete)

export const DEFAULT_PERMISSIONS = (): Permission[] =>
  ALL_MODULES.map(m => ({
    module: m.key,
    canView: false,
    canCreate: false,
    canEdit: false,
    canDelete: false,
  }))