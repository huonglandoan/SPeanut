import type { ExtraIncomeRecord } from '@/lib/payroll';

export async function fetchExtraIncomes(): Promise<ExtraIncomeRecord[]> {
  const res = await fetch('/api/extra-incomes', { credentials: 'same-origin' });
  if (res.status === 401) return [];
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Lỗi tải khoản thu thêm.');
  return data as ExtraIncomeRecord[];
}

export async function createExtraIncome(params: {
  year: number;
  month: number;
  name: string;
  amount: number;
}): Promise<ExtraIncomeRecord> {
  const res = await fetch('/api/extra-incomes', {
    method: 'POST',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Lỗi thêm khoản thu ngoài.');
  return data as ExtraIncomeRecord;
}

export async function deleteExtraIncome(id: string): Promise<void> {
  const res = await fetch(`/api/extra-incomes?id=${encodeURIComponent(id)}`, {
    method: 'DELETE',
    credentials: 'same-origin',
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data?.error || 'Lỗi xóa khoản thu ngoài.');
}
