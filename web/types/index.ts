export interface Tenant {
  id: string;
  name: string;
  slug: string;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'OWNER' | 'ADMIN' | 'MANAGER' | 'VIEWER';
  tenant: Tenant;
}

export interface AuthResponse {
  access_token: string;
  user: User;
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

export interface PayrollItem {
  id: string;
  worker_id: string;
  weight_sum: string;
  daily_wage: string;
  supply_amount: string;
  tax_amount: string;
  net_payment: string;
  weight_detail?: Record<string, number>;
  worker?: { id: string; name: string; trade_type?: string };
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
