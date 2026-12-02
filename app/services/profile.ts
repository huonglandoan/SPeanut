export interface ProfileData {
  id?: string;
  email?: string;
  full_name?: string;
  avatar?: string;
  bank_brand?: string;
  bank_number?: string;
  bank_owner?: string;
  qr_code?: string;
}

export async function fetchProfile(): Promise<ProfileData> {
  const response = await fetch('/api/profile', { credentials: 'same-origin' });
  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (!response.ok) throw new Error(text || 'Không thể tải thông tin cá nhân.');
  }

  if (response.status === 401) {
    return {} as ProfileData;
  }
  if (!response.ok) {
    throw new Error(String(data?.error || 'Không thể tải thông tin cá nhân.'));
  }
  return data as ProfileData;
}

export async function updateProfile(profileData: Partial<ProfileData>): Promise<ProfileData> {
  const response = await fetch('/api/profile', {
    method: 'PUT',
    credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(profileData),
  });

  const text = await response.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    if (!response.ok) throw new Error(text || 'Không thể lưu thông tin cá nhân.');
  }

  if (response.status === 401) {
    throw new Error('Chưa đăng nhập. Vui lòng đăng nhập để cập nhật thông tin.');
  }
  if (!response.ok) {
    throw new Error(String(data?.error || 'Không thể lưu thông tin cá nhân.'));
  }
  return data as ProfileData;
}
