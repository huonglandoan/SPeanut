// app/components/profile/ProfileEditModal.tsx
'use client';
import React, { useState } from 'react';
import Image from 'next/image';
import { ChevronDown, ChevronUp, Loader2, Upload, X } from 'lucide-react';
import { sanitizeBankNumber, sanitizeBankOwner, scanAndCropQrFile } from '@/lib/vietqr';
import profileStyles from '../../styles/Profile.module.css';
import AvatarCropModal from './AvatarCropModal';
import formStyles from './ProfileEditModal.module.css';

interface ProfileEditModalProps {
  avatar: string;
  setAvatar: (val: string) => void;
  fullName: string;
  setFullName: (val: string) => void;
  email: string;
  bankBrand: string;
  setBankBrand: (val: string) => void;
  bankNumber: string;
  setBankNumber: (val: string) => void;
  bankOwner: string;
  setBankOwner: (val: string) => void;
  qrCode: string;
  setQrCode: (val: string) => void;
  saving: boolean;
  onSaveProfile: (e: React.FormEvent) => void;
  onClose: () => void;
}

export default function ProfileEditModal({
  avatar,
  setAvatar,
  fullName,
  setFullName,
  email,
  bankBrand,
  setBankBrand,
  bankNumber,
  setBankNumber,
  bankOwner,
  setBankOwner,
  qrCode,
  setQrCode,
  saving,
  onSaveProfile,
  onClose,
}: ProfileEditModalProps) {
  const [tempAvatarSrc, setTempAvatarSrc] = useState<string | null>(null);
  const [showBankFields, setShowBankFields] = useState(
    Boolean(bankNumber || (qrCode && qrCode !== '/default_qr.png'))
  );

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      setTempAvatarSrc(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  const handleQrCodeChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const scanned = await scanAndCropQrFile(file);
    if (scanned.owner) {
      setBankOwner(scanned.owner);
      if (!fullName.trim()) setFullName(scanned.owner);
    }
    if (scanned.number) setBankNumber(scanned.number);
    if (scanned.brand) setBankBrand(scanned.brand);
    setQrCode(scanned.qrDataUrl);
  };

  const handleClose = () => {
    setTempAvatarSrc(null);
    onClose();
  };

  return (
    <div className={profileStyles.modalOverlay} onClick={handleClose}>
      <div className={profileStyles.modalContent} onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className={profileStyles.closeBtn}
          onClick={handleClose}
          title="Đóng"
        >
          <X size={18} />
        </button>

        {tempAvatarSrc ? (
          <AvatarCropModal
            key={tempAvatarSrc}
            src={tempAvatarSrc}
            onCancel={() => setTempAvatarSrc(null)}
            onConfirm={(croppedUrl) => {
              setAvatar(croppedUrl);
              setTempAvatarSrc(null);
            }}
          />
        ) : (
          <form
            onSubmit={onSaveProfile}
            className={formStyles.formSection}
            style={{ border: 'none', boxShadow: 'none', padding: 0 }}
          >
            <h4
              className={profileStyles.sectionTitle}
              style={{
                margin: 0,
                fontSize: '18px',
                textTransform: 'none',
                letterSpacing: 'normal',
              }}
            >
              Chỉnh sửa thông tin
            </h4>

            <div className={formStyles.inputGroup}>
              <label className={formStyles.inputLabel}>Họ và tên</label>
              <input
                type="text"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className={formStyles.inputField}
                placeholder="Nhập họ và tên..."
                required
              />
            </div>

            <div className={formStyles.inputGroup}>
              <label className={formStyles.inputLabel}>Email đăng nhập (Mặc định)</label>
              <input
                type="email"
                value={email}
                disabled
                readOnly
                className={formStyles.inputField}
                style={{
                  opacity: 0.7,
                  cursor: 'not-allowed',
                  backgroundColor: 'var(--bg-app)',
                }}
              />
            </div>

            <div className={formStyles.inputGroup}>
              <label className={formStyles.inputLabel}>Ảnh đại diện</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '8px' }}>
                <div
                  style={{
                    position: 'relative',
                    width: '60px',
                    height: '60px',
                    borderRadius: '50%',
                    overflow: 'hidden',
                    flexShrink: 0,
                    backgroundColor: avatar === '/avatar.png' ? 'var(--bg-card)' : 'transparent',
                    border:
                      avatar === '/avatar.png' ? '2px solid var(--border, #e2e8f0)' : 'none',
                  }}
                >
                  <Image
                    src={avatar}
                    alt="Avatar Preview"
                    unoptimized
                    fill
                    style={
                      avatar === '/avatar.png'
                        ? { objectFit: 'contain', padding: '6px' }
                        : { objectFit: 'cover', border: '2px solid var(--border, #e2e8f0)' }
                    }
                    className={avatar === '/avatar.png' ? '' : profileStyles.avatarImage}
                  />
                </div>
                <div className={formStyles.fileInputWrapper} style={{ flex: 1 }}>
                  <label className={formStyles.fileInputLabel}>
                    <Upload size={16} />
                    <span>Tải lên ảnh đại diện mới...</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleAvatarChange}
                      className={formStyles.fileInput}
                    />
                  </label>
                </div>
              </div>
            </div>

            <div
              style={{
                borderTop: '1px solid var(--border)',
                paddingTop: '10px',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              <button
                type="button"
                onClick={() => setShowBankFields((prev) => !prev)}
                style={{
                  background: 'transparent',
                  border: 'none',
                  padding: 0,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  fontSize: '12.5px',
                  fontWeight: 600,
                  color: 'var(--muted-foreground)',
                  cursor: 'pointer',
                }}
              >
                <span>Thông tin chuyển khoản / QR (tùy chọn)</span>
                {showBankFields ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              {showBankFields && (
                <>
                  <div className={formStyles.inputGroup}>
                    <label className={formStyles.inputLabel}>QR chuyển khoản</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {qrCode && qrCode !== '/default_qr.png' && (
                        <div
                          style={{
                            display: 'flex',
                            gap: '14px',
                            alignItems: 'center',
                            padding: '10px',
                            borderRadius: '12px',
                            border: '1px solid var(--border, #e2e8f0)',
                            backgroundColor: 'var(--bg-app, #f8fafc)',
                          }}
                        >
                          <div style={{ position: 'relative', width: '64px', height: '64px', flexShrink: 0 }}>
                            <Image
                              src={qrCode}
                              alt="QR Preview"
                              unoptimized
                              fill
                              style={{
                                objectFit: 'contain',
                                borderRadius: '8px',
                                backgroundColor: '#fff',
                                border: '1px solid var(--border, #e2e8f0)',
                              }}
                            />
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '3px', fontSize: '12.5px' }}>
                            <span style={{ color: 'var(--text-main)' }}>
                              <strong>{bankBrand || 'Chưa rõ ngân hàng'}</strong>
                            </span>
                            <span style={{ color: 'var(--text-main)' }}>{bankNumber || '---'}</span>
                            <span style={{ color: 'var(--muted-foreground)' }}>{bankOwner || '---'}</span>
                          </div>
                        </div>
                      )}

                      <div className={formStyles.fileInputWrapper}>
                        <label className={formStyles.fileInputLabel}>
                          <Upload size={16} />
                          <span>Tải lên ảnh QR ngân hàng...</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleQrCodeChange}
                            className={formStyles.fileInput}
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className={formStyles.inputGroup}>
                    <label className={formStyles.inputLabel}>Tên ngân hàng</label>
                    <input
                      type="text"
                      value={bankBrand}
                      onChange={(e) => setBankBrand(e.target.value)}
                      className={formStyles.inputField}
                      placeholder="Ví dụ: MB BANK, Techcombank..."
                    />
                  </div>

                  <div className={formStyles.inputGroup}>
                    <label className={formStyles.inputLabel}>Số tài khoản</label>
                    <input
                      type="text"
                      value={bankNumber}
                      onChange={(e) => setBankNumber(sanitizeBankNumber(e.target.value))}
                      className={formStyles.inputField}
                      placeholder="Ví dụ: 97042292..."
                    />
                  </div>

                  <div className={formStyles.inputGroup}>
                    <label className={formStyles.inputLabel}>Tên tài khoản (Chủ thẻ)</label>
                    <input
                      type="text"
                      value={bankOwner}
                      onChange={(e) => setBankOwner(sanitizeBankOwner(e.target.value))}
                      className={formStyles.inputField}
                      placeholder="Ví dụ: NGUYEN VAN A..."
                    />
                  </div>
                </>
              )}
            </div>

            <button type="submit" className={formStyles.saveBtn} disabled={saving}>
              {saving ? (
                <>
                  <Loader2 size={16} style={{ animation: 'spin 1s linear infinite' }} /> Đang lưu...
                </>
              ) : (
                'Lưu thông tin'
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
