// Core normalized DB V2 domain models shared across services, API routes, payroll, and UI.

export type ClassType = 'FIXED' | 'EXTRA';
export type OverrideAction = 'OFF' | 'EXTRA';
export type ExtraIncomeStatus = 'ACTIVE' | 'REJECTED';

export interface ClassRecord {
  id: number;
  user_id?: string;
  name: string;
  short_name: string;
  type: ClassType;
  created_at?: string;
}

export interface ClassRateRecord {
  id: number;
  class_id: number;
  rate_per_session: number;
  valid_from: string;        // 'YYYY-MM-DD'
  valid_to: string | null;   // 'YYYY-MM-DD' | null
  created_at?: string;
}

export interface ClassScheduleRecord {
  id: number;
  class_id: number;
  day_of_week: number;       // 0 (CN) .. 6 (T7)
  start_time: string;        // 'HH:MM:SS' | 'HH:MM'
  end_time: string;          // 'HH:MM:SS' | 'HH:MM'
  valid_from: string;        // 'YYYY-MM-DD'
  valid_to: string | null;   // 'YYYY-MM-DD' | null
}

export interface SessionOverrideRecord {
  id: number;
  user_id?: string;
  class_id: number;
  session_date: string;      // 'YYYY-MM-DD'
  action: OverrideAction;
  start_time: string | null;
  end_time: string | null;
  rate_override: number | null;
  note: string | null;
  created_at?: string;
}

export interface ExtraIncomeRecord {
  id: string;
  user_id?: string;
  year: number;
  month: number;             // 1 .. 12
  name: string;
  amount: number;
  status: ExtraIncomeStatus;
  reject_reason?: string | null;
  created_at?: string;
}

export interface CalendarBundle {
  classes: ClassRecord[];
  rates: ClassRateRecord[];
  schedules: ClassScheduleRecord[];
  overrides: SessionOverrideRecord[];
}
