import type { ExtraIncomeRecord } from '@/lib/payroll';

export interface ExtraIncomeLegacyDiffItem {
  id: string;
  name: string;
  amount: number;
  status?: string;
  rejectReason?: string;
}

export interface AuditLogItem {
  id?: string | number;
  target_user_id?: string;
  old_value?: Record<string, ExtraIncomeLegacyDiffItem[]> | null;
  new_value?: Record<string, ExtraIncomeLegacyDiffItem[]> | null;
  created_at?: string;
}

export type ExtraIncomeDisplayItem = ExtraIncomeRecord;

export const MONTHS = [
  'Tháng 1',
  'Tháng 2',
  'Tháng 3',
  'Tháng 4',
  'Tháng 5',
  'Tháng 6',
  'Tháng 7',
  'Tháng 8',
  'Tháng 9',
  'Tháng 10',
  'Tháng 11',
  'Tháng 12',
];
