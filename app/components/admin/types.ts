import type {
  ClassRateRecord,
  ClassRecord,
  ClassScheduleRecord,
  ExtraIncomeRecord,
  SessionOverrideRecord,
} from '@/lib/payroll';

export interface AdminUser {
  id: string;
  full_name?: string | null;
  email?: string | null;
  avatar?: string | null;
  qr_code?: string | null;
  bank_brand?: string | null;
  bank_number?: string | null;
  bank_owner?: string | null;
}

export type AdminClass = ClassRecord & { user_id: string };
export type AdminRate = ClassRateRecord;
export type AdminSchedule = ClassScheduleRecord & { key?: string };
export type AdminOverride = SessionOverrideRecord;
export type AdminExtraIncome = ExtraIncomeRecord;

export interface TypicalClassGroup extends AdminClass {
  classKey: string;
  rate_per_session: number;
  teacherIds: string[];
  typicalSchedules: AdminSchedule[];
}

export interface AuditLogDiffItem {
  id?: string;
  name: string;
  amount: number;
  status?: string;
  rejectReason?: string;
}

export type ExtraIncomeItem = AuditLogDiffItem;

export interface AuditLogDiffClass {
  name?: string;
  short_name?: string;
  rate_per_session?: number;
  full_name?: string;
  month?: number;
  year?: number;
}

export interface AuditLogRecord {
  id: string | number;
  created_at: string;
  admin_email: string;
  target_user_email: string;
  action: string;
  old_value?: (AuditLogDiffClass & Record<string, AuditLogDiffItem[] | unknown>) | null;
  new_value?: (AuditLogDiffClass & Record<string, AuditLogDiffItem[] | unknown>) | null;
}

export interface UserMonthlySalarySummary {
  totalSalary: number;
  totalExtra: number;
  totalEarnings: number;
  totalActive: number;
  classesCount: number;
}

export const WEEKDAYS_LABELS = [
  'Chủ Nhật',
  'Thứ Hai',
  'Thứ Ba',
  'Thứ Tư',
  'Thứ Năm',
  'Thứ Sáu',
  'Thứ Bảy',
];

export const MONTHS = [
  'Tháng 1', 'Tháng 2', 'Tháng 3', 'Tháng 4', 'Tháng 5', 'Tháng 6',
  'Tháng 7', 'Tháng 8', 'Tháng 9', 'Tháng 10', 'Tháng 11', 'Tháng 12',
];
