// app/components/ai/AiCardParts.tsx
'use client';
import React from 'react';
import { Check, Loader2, Trash2 } from 'lucide-react';
import AiMarkdownText from './AiMarkdownText';
import styles from './AiPreviewCards.module.css';

export function WarningBanner({ text }: { text: string }) {
  if (!text.includes('⚠️')) return null;
  return (
    <div
      style={{
        backgroundColor: 'rgba(235, 87, 87, 0.08)',
        borderLeft: '4px solid #eb5757',
        padding: '10px 12px',
        borderRadius: '8px',
        color: '#eb5757',
        fontSize: '12.5px',
        lineHeight: '1.4',
        fontWeight: 600,
        marginBottom: '10px',
      }}
    >
      <AiMarkdownText text={text} />
    </div>
  );
}

export function ActionButtons({
  label,
  isProcessing,
  resolved,
  onConfirm,
  onDismiss,
  confirmStyle,
  icon = 'check',
}: {
  label: string;
  isProcessing: boolean;
  resolved?: boolean;
  onConfirm: () => void;
  onDismiss: () => void;
  confirmStyle?: React.CSSProperties;
  icon?: 'check' | 'trash';
}) {
  if (resolved) {
    return (
      <div
        style={{
          fontSize: '12px',
          fontWeight: 700,
          color: '#00B383',
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          paddingTop: '4px',
        }}
      >
        <Check size={14} />
        <span>Đã xác nhận thực hiện</span>
      </div>
    );
  }
  return (
    <div className={styles.previewActions}>
      <button
        type="button"
        className={styles.confirmBtn}
        style={confirmStyle}
        onClick={onConfirm}
        disabled={isProcessing}
      >
        {isProcessing ? (
          <Loader2 size={14} className="animate-spin" />
        ) : icon === 'trash' ? (
          <Trash2 size={14} />
        ) : (
          <Check size={14} />
        )}
        {label}
      </button>
      <button
        type="button"
        className={styles.cancelBtn}
        onClick={onDismiss}
        disabled={isProcessing}
      >
        Hủy bỏ
      </button>
    </div>
  );
}
