// app/components/guide/GuideModal.tsx
'use client';

import React from 'react';
import { BookOpen, Calendar, Sparkles, Wallet, X } from 'lucide-react';
import profileStyles from '../../styles/Profile.module.css';

interface GuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GUIDE_ITEMS = [
  {
    icon: BookOpen,
    title: 'Quản lý Lớp học (All-in-One)',
    desc: 'Phân loại lớp Cố định hàng tuần và lớp Extra từng buổi. Khi đổi giá tiền hoặc lịch dạy, chỉ cần sửa trực tiếp và chọn ngày áp dụng — hệ thống tự động tách giai đoạn để bảo vệ số liệu lương các tháng trước.',
  },
  {
    icon: Calendar,
    title: 'Lịch dạy, Báo nghỉ & Google Calendar',
    desc: 'Chọn ngày trên lịch để xem chi tiết ca dạy và bấm trực tiếp vào thẻ lớp để đánh dấu nghỉ. Hỗ trợ đồng bộ toàn bộ lịch dạy tháng sang Google Calendar.',
  },
  {
    icon: Wallet,
    title: 'Ví Thu nhập Minh bạch',
    desc: 'Tự động tính thù lao theo từng chặng giá nếu có thay đổi giữa tháng, cộng các khoản thu thêm và sao chép nhanh tin nhắn báo cáo buổi dạy theo tháng.',
  },
  {
    icon: Sparkles,
    title: 'Trợ lý Peanut AI',
    desc: 'Bấm nút Trái tim tím ở thanh dưới cùng để tạo lớp mới, dời lịch, báo nghỉ dạy bù hoặc hỏi thống kê thu nhập bằng tiếng Việt tự nhiên.',
  },
];

export function GuideModal({ isOpen, onClose }: GuideModalProps) {
  if (!isOpen) return null;

  return (
    <div className={profileStyles.modalOverlay} onClick={onClose}>
      <div
        className={profileStyles.modalContent}
        style={{ maxWidth: '560px', borderRadius: '24px' }}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          className={profileStyles.closeBtn}
          onClick={onClose}
          title="Đóng"
          aria-label="Đóng hướng dẫn"
        >
          <X size={18} />
        </button>

        <h3
          style={{
            fontSize: '20px',
            fontWeight: 800,
            color: 'var(--text-title)',
            marginBottom: '10px',
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
          }}
        >
          Hướng dẫn sử dụng SPeanut
        </h3>
        <p
          style={{
            fontSize: '13.5px',
            lineHeight: '1.55',
            color: 'var(--text-main)',
            margin: '0 0 16px 0',
          }}
        >
          Công cụ quản lý lớp học, lịch giảng dạy và tự động tính lương dành riêng cho giáo viên &amp; gia sư.
        </p>

        <div
          style={{
            display: 'grid',
            gap: '10px',
            maxHeight: '380px',
            overflowY: 'auto',
            paddingRight: '4px',
          }}
        >
          {GUIDE_ITEMS.map(({ icon: Icon, title, desc }) => (
            <div
              key={title}
              style={{
                display: 'flex',
                gap: '12px',
                padding: '12px 14px',
                borderRadius: '14px',
                backgroundColor: 'rgba(115, 91, 242, 0.05)',
                border: '1px solid rgba(115, 91, 242, 0.14)',
                textAlign: 'left',
              }}
            >
              <Icon
                size={20}
                style={{ color: 'var(--primary, #735BF2)', flexShrink: 0, marginTop: '2px' }}
              />
              <div>
                <strong
                  style={{
                    color: 'var(--text-title)',
                    display: 'block',
                    marginBottom: '3px',
                    fontSize: '14px',
                  }}
                >
                  {title}
                </strong>
                <span style={{ fontSize: '13px', lineHeight: '1.5', color: 'var(--text-main)' }}>
                  {desc}
                </span>
              </div>
            </div>
          ))}
        </div>

        <div style={{ marginTop: '20px' }}>
          <button
            type="button"
            onClick={onClose}
            style={{
              width: '100%',
              padding: '12px',
              backgroundColor: 'var(--primary, #735BF2)',
              color: '#fff',
              border: 'none',
              borderRadius: '12px',
              fontWeight: 700,
              cursor: 'pointer',
              fontSize: '14px',
            }}
          >
            Đã hiểu
          </button>
        </div>
      </div>
    </div>
  );
}
