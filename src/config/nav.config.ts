import {
  LayoutDashboard, Package, Tags,
  FileText, Users2, GitBranch, BarChart3,
  Calendar, Bell, Settings, ArrowLeftRight,
  Palette, Receipt, User, Lock,
  SatelliteDish, CalendarDays, Wallet, ClipboardList, Target, Truck,
  CalendarCheck, Baby, Stethoscope, PieChart, PackageCheck, IndianRupee, SlidersHorizontal, HeartHandshake, FileUp,
} from 'lucide-react'

export type Role = 'SUPER_ADMIN' | 'BRANCH_ADMIN' | 'STAFF'

export type ModuleKey =
  | 'DASHBOARD' | 'USERS' | 'STOCK' | 'MEETINGS' | 'REPORTS'
  | 'BRANCHES' | 'NOTIFICATIONS' | 'PRODUCTS' | 'CATEGORIES'
  | 'DEALERS' | 'SETTINGS' | 'SALES' | 'STOCK_TRANSFER'
  | 'ATTENDANCE' | 'INVOICES' | 'EXPENSES'
  | 'LEADS' | 'DELIVERY_CHALLANS' | 'TASKS'
  | 'THERAPY_SESSIONS' | 'CHILDREN' | 'THERAPISTS' | 'THERAPY_PACKAGES' | 'PAYROLL' | 'THERAPY_SETTINGS'

export interface NavChild {
  label: string
  href: string
  icon: React.ElementType
  roles?: Role[]
  module?: ModuleKey
  badge?: string
}

export interface NavItem {
  label: string
  href: string
  icon: React.ElementType
  roles?: Role[]
  badge?: string
  module?: ModuleKey
  children?: NavChild[]
  /** Show the group only with the children the user can open (by module). */
  filterChildren?: boolean
}

export const navItems: NavItem[] = [
  // 1. Dashboard
  { label: 'Dashboard', href: '/dashboard', icon: LayoutDashboard, module: 'DASHBOARD' },

  // 2. Products → Sub Menu → Categories
  {
    label: 'Products',
    href: '/dashboard/products',
    icon: Package,
    module: 'PRODUCTS',
    children: [
      { label: 'All Products', href: '/dashboard/products',   icon: Package, module: 'PRODUCTS' },
      { label: 'Categories',   href: '/dashboard/categories', icon: Tags,    module: 'CATEGORIES' },
    ],
  },

  // 3. Stock Transfer
  { label: 'Stock Transfer', href: '/dashboard/stock-transfer', icon: ArrowLeftRight, module: 'STOCK_TRANSFER' },

  // 4. Dealers
  { label: 'Dealers', href: '/dashboard/dealers', icon: Users2, module: 'DEALERS' },

  // Leads (enquiry pipeline) — every logged-in user, own branch
  { label: 'Leads', href: '/dashboard/leads', icon: Target, module: 'LEADS' },

  // 5. Invoices
  { label: 'Invoices', href: '/dashboard/invoices', icon: FileText, module: 'INVOICES' },

  // Delivery challans (goods sent out; documents only) — every logged-in user, own branch
  { label: 'Delivery Challans', href: '/dashboard/delivery-challans', icon: Truck, module: 'DELIVERY_CHALLANS' },

  // Therapy clinic: sessions, children, packages, salary
  {
    label: 'Therapy',
    href: '/dashboard/therapy',
    icon: HeartHandshake,
    filterChildren: true,
    children: [
      { label: "Today's Sessions",    href: '/dashboard/therapy/today',      icon: CalendarCheck,     module: 'THERAPY_SESSIONS' },
      { label: 'Children',            href: '/dashboard/therapy/children',   icon: Baby,              module: 'CHILDREN' },
      { label: 'Therapists',          href: '/dashboard/therapy/therapists', icon: Stethoscope,       module: 'THERAPISTS' },
      { label: 'Sessions Overview',   href: '/dashboard/therapy/overview',   icon: PieChart,          module: 'THERAPY_SESSIONS' },
      { label: 'Packages & Renewals', href: '/dashboard/therapy/packages',   icon: PackageCheck,      module: 'THERAPY_PACKAGES', badge: 'renewals' },
      { label: 'Staff Salary',        href: '/dashboard/therapy/salary',     icon: IndianRupee,       module: 'PAYROLL' },
      { label: 'Therapy Settings',    href: '/dashboard/therapy/settings',   icon: SlidersHorizontal, module: 'THERAPY_SETTINGS' },
      { label: 'Import from Sheet',   href: '/dashboard/therapy/import',     icon: FileUp, module: 'THERAPY_SETTINGS' },
    ],
  },

  // 6. Expenses
  { label: 'Expenses', href: '/dashboard/expenses', icon: Wallet, module: 'EXPENSES' },

  // 7. Meetings
  { label: 'Meetings', href: '/dashboard/meetings', icon: Calendar, module: 'MEETINGS' },

  // 8. Attendance + Tasks → dropdown
  {
    label: 'Attendance',
    href: '/dashboard/attendance',
    icon: CalendarDays,
    module: 'ATTENDANCE',
    children: [
      {
        label: 'Attendance',
        href: '/dashboard/attendance',
        icon: CalendarDays,
        module: 'ATTENDANCE',
      },
      {
        label: 'Tasks',
        href: '/dashboard/tasks',
        icon: ClipboardList,
      },
    ],
  },

  // 9. Sales
  { label: 'Sales', href: '/dashboard/sales', icon: SatelliteDish, module: 'SALES' },

  // 10. Reports
  { label: 'Reports', href: '/dashboard/reports', icon: BarChart3, module: 'REPORTS' },

  // 11. Settings
  {
    label: 'Settings',
    href: '/dashboard/settings',
    icon: Settings,
    module: 'SETTINGS',
    children: [
      { label: 'Users',            href: '/dashboard/users',               icon: Users2,    module: 'USERS' },
      { label: 'Branches',         href: '/dashboard/branches',            icon: GitBranch, module: 'BRANCHES' },
      { label: 'Notifications',    href: '/dashboard/notifications',       icon: Bell,      module: 'NOTIFICATIONS' },
      { label: 'Appearance',       href: '/dashboard/settings/appearance', icon: Palette },
      { label: 'Invoice Settings', href: '/dashboard/settings/invoice',    icon: Receipt },
      { label: 'Account',          href: '/dashboard/settings/account',    icon: User },
      { label: 'Security',         href: '/dashboard/settings/security',   icon: Lock },
    ],
  },
]