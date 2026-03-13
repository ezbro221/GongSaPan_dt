export interface Tenant {
  id: string;
  name: string;
  slug: string;
  invite_code?: string;
}

export type UserRole = 'OWNER' | 'EMPLOYEE' | 'ADMIN' | 'MANAGER' | 'VIEWER';
export type UserStatus = 'ACTIVE' | 'PENDING' | 'REJECTED';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  tenant: Tenant;
}

export interface EmployeeUser {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface AuthResponse {
  access_token?: string;
  user?: User;
  pending?: boolean;
  message?: string;
}

export type SiteStatus = 'PLANNING' | 'ACTIVE' | 'PAUSED' | 'COMPLETED';

export interface Site {
  id: string;
  name: string;
  address?: string;
  start_date?: string;
  end_date?: string;
  status: SiteStatus;
  contract_amount?: string;
  _count?: { site_workers: number };
}

export interface Worker {
  id: string;
  name: string;
  phone?: string;
  trade_type?: string;
  worker_type: string;
  daily_wage: string;
  bank_name?: string;
  bank_account?: string;
  is_active: boolean;
}

export interface AttendanceCodeRule {
  id: string;
  code: string;
  label: string;
  weight: string;
  is_active: boolean;
}

export interface AttendanceRecord {
  id: string;
  site_id: string;
  worker_id: string;
  work_date: string;
  attendance_code: string;
  weight: string;
  worker?: { id: string; name: string; trade_type?: string };
  site?: { id: string; name: string };
}

export type PayrollStatus = 'DRAFT' | 'CALCULATED' | 'CONFIRMED';

export interface PayrollPeriod {
  id: string;
  period_start: string;
  period_end: string;
  status: PayrollStatus;
  total_supply?: string;
  total_tax?: string;
  total_net?: string;
  confirmed_count?: number;
  _count?: { payroll_items: number };
}

export interface PayrollItemDayDetail {
  weight: number;
  site_id: string;
  wage: number;
  wage_source: 'site_override' | 'worker_default';
}

export interface PayrollItem {
  id: string;
  worker_id: string;
  weight_sum: string;
  daily_wage: string;
  supply_amount: string;
  tax_amount: string;
  net_payment: string;
  is_manual_override: boolean;
  weight_detail?: Record<string, PayrollItemDayDetail>;
  worker: { id: string; name: string; trade_type?: string | null; bank_name?: string | null; bank_account?: string | null };
}

export interface SiteDayNote {
  id: string;
  note_date: string;
  content: string;
}


export interface MaterialEntry {
  id: string;
  material_name: string;
  unit?: string;
  quantity: string;
  unit_price: string;
  supply_amount: string;
  tax_amount: string;
  total_amount: string;
  entry_date: string;
  note?: string;
  supplier?: { id: string; name: string };
  site?: { id: string; name: string };
}

export interface Supplier {
  id: string;
  name: string;
  contact_name?: string;
  phone?: string;
  business_number?: string;
}

export interface SiteExpense {
  id: string;
  label: string;
  amount: string;
  expense_date: string;
  note?: string;
}

export interface CostMonthly {
  month: string;
  labor: number;
  material: number;
  other: number;
}

export interface CostSummary {
  monthly: CostMonthly[];
  totals: { labor: number; material: number; other: number };
}
