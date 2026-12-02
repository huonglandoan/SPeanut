// app/components/ai/AiSettingsForm.tsx
'use client';
import React from 'react';
import styles from '../../styles/AiAssistant.module.css';
import cardStyles from './AiPreviewCards.module.css';

interface AiSettingsFormProps {
  ninerouterUrl: string;
  setNinerouterUrl: (val: string) => void;
  ninerouterKey: string;
  setNinerouterKey: (val: string) => void;
  onSave: (e: React.FormEvent) => void;
  onCancel: () => void;
}

export default function AiSettingsForm({
  ninerouterUrl,
  setNinerouterUrl,
  ninerouterKey,
  setNinerouterKey,
  onSave,
  onCancel,
}: AiSettingsFormProps) {
  return (
    <form onSubmit={onSave} className={styles.settingsForm}>
      <h3 className={styles.settingsTitle}>Cấu hình kết nối 9Router</h3>
      <div className={styles.formGroup}>
        <label className={styles.formLabel}>9Router API URL</label>
        <input
          type="url"
          className={styles.formInput}
          placeholder="Ví dụ: https://9router.decolua.com"
          value={ninerouterUrl}
          onChange={(e) => setNinerouterUrl(e.target.value)}
          required
        />
      </div>
      <div className={styles.formGroup}>
        <label className={styles.formLabel}>9Router Authorization Key (Nếu có)</label>
        <input
          type="password"
          className={styles.formInput}
          placeholder="Nhập API Key hoặc token..."
          value={ninerouterKey}
          onChange={(e) => setNinerouterKey(e.target.value)}
        />
      </div>
      <p className={styles.settingsNotice}>
        Thông tin kết nối sẽ được lưu cục bộ trên trình duyệt của bạn (localStorage) và được
        truyền bảo mật qua headers.
      </p>
      <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
        <button type="submit" className={cardStyles.confirmBtn} style={{ margin: 0 }}>
          Lưu cấu hình
        </button>
        <button type="button" className={cardStyles.cancelBtn} onClick={onCancel}>
          Hủy
        </button>
      </div>
    </form>
  );
}
