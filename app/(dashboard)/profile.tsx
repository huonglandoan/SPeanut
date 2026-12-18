// app/(dashboard)/profile.tsx
'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  CheckCircle2,
  Download,
  Edit3,
  HelpCircle,
  LogOut,
  Monitor,
  Smartphone,
  Sparkles,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { sanitizeBankNumber, sanitizeBankOwner } from '@/lib/vietqr';
import { updateProfile } from '../services/profile';
import profileStyles from '../styles/Profile.module.css';
import { PeanutLoader } from '../components/Loader';
import AiAssistant from '../components/AiAssistant';
import { GuideModal } from '../components/guide/GuideModal';
import { useAppData } from '../components/AppDataContext';
import ProfileEditModal from '../components/profile/ProfileEditModal';
import ProfileIncomeChart from '../components/profile/ProfileIncomeChart';
import { PwaInstallModal } from '../components/pwa/PwaInstallBanner';
import { useDeviceEnvironment } from '../components/pwa/useDeviceEnvironment';

interface ProfileViewProps {
  activeNav: number;
}

export default function ProfileView({ activeNav }: ProfileViewProps) {
  const {
    profile,
    profileLoading,
    setProfile,
    refreshProfile,
    calendarBundle,
    calendarLoading,
    refreshCalendar,
    extraIncomes,
    extraIncomesLoading,
    refreshExtraIncomes,
  } = useAppData();

  const [avatar, setAvatar] = useState('/avatar.png');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [bankBrand, setBankBrand] = useState('');
  const [bankNumber, setBankNumber] = useState('');
  const [bankOwner, setBankOwner] = useState('');
  const [qrCode, setQrCode] = useState('/default_qr.png');
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [showToast, setShowToast] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toastMessage, setToastMessage] = useState('');
  const [isGuideModalOpen, setIsGuideModalOpen] = useState(false);
  const [isPwaModalOpen, setIsPwaModalOpen] = useState(false);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);

  const { ready: envReady, isStandalone, isMobile, canPromptInstall, modeLabel, promptInstall } =
    useDeviceEnvironment();

  useEffect(() => {
    if (activeNav !== 3) return;
    refreshCalendar();
    refreshExtraIncomes();
    if (!profile) {
      void refreshProfile();
    }
  }, [activeNav, profile, refreshCalendar, refreshExtraIncomes, refreshProfile]);

  const displayAvatar = profile?.avatar || '/avatar.png';
  const displayName = profile?.full_name || 'Gia sư SPeanut';
  const displayEmail = profile?.email || '---';
  const canEdit = Boolean(profile?.email);

  const handleOpenEditModal = () => {
    setAvatar(profile?.avatar || '/avatar.png');
    setFullName(profile?.full_name || '');
    setEmail(profile?.email || '');
    setBankBrand(profile?.bank_brand || '');
    setBankNumber(profile?.bank_number || '');
    setBankOwner(profile?.bank_owner || '');
    setQrCode(profile?.qr_code || '/default_qr.png');
    setIsEditModalOpen(true);
  };

  const showToastMsg = (msg: string) => {
    setToastMessage(msg);
    setShowToast(true);
    setTimeout(() => setShowToast(false), 3000);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    const cleanBankNumber = sanitizeBankNumber(bankNumber);
    const cleanBankOwner = sanitizeBankOwner(bankOwner);

    if (bankNumber && !/^\d+$/.test(cleanBankNumber)) {
      alert('Số tài khoản chỉ được phép chứa chữ số!');
      setSaving(false);
      return;
    }

    try {
      const freshData = await updateProfile({
        full_name: fullName.trim() || cleanBankOwner,
        avatar,
        bank_brand: bankBrand,
        bank_number: cleanBankNumber,
        bank_owner: cleanBankOwner,
        qr_code: qrCode,
      });
      setProfile(freshData);
      setIsEditModalOpen(false);
      showToastMsg('Đã lưu thay đổi thành công!');
    } catch (err) {
      console.error('Lỗi lưu profile:', err);
      showToastMsg('Lỗi khi lưu thông tin. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleInstallAppClick = async () => {
    if (canPromptInstall) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        showToastMsg('Đã cài SPeanut ra màn hình chính!');
        return;
      }
      if (outcome === 'dismissed') return;
    }
    setIsPwaModalOpen(true);
  };

  const handleSignOut = async () => {
    if (typeof document !== 'undefined') {
      document.cookie = 'google_provider_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
      document.cookie =
        'google_provider_refresh_token=; path=/; expires=Thu, 01 Jan 1970 00:00:01 GMT;';
    }
    if (typeof window !== 'undefined') {
      try {
        window.sessionStorage.removeItem('speanut_gcal_token_v1');
      } catch {}
    }
    await supabase.auth.signOut();
  };

  return (
    <div className={profileStyles.profileWrapper}>
      {profileLoading && !profile ? (
        <div
          className={profileStyles.profileCard}
          style={{ minHeight: '220px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
        >
          <PeanutLoader text="Đang tải thông tin cá nhân..." />
        </div>
      ) : (
        <>
          <div className={profileStyles.profileCard}>
            {canEdit && (
              <button
                type="button"
                className={profileStyles.editBtn}
                onClick={handleOpenEditModal}
                title="Chỉnh sửa thông tin"
                aria-label="Chỉnh sửa thông tin cá nhân"
              >
                <Edit3 size={17} />
              </button>
            )}

            <div className={profileStyles.profileHeaderRow}>
              <div className={profileStyles.avatarContainer}>
                <div
                  style={
                    displayAvatar === '/avatar.png'
                      ? {
                          position: 'relative',
                          width: '100%',
                          height: '100%',
                          borderRadius: '50%',
                          backgroundColor: 'var(--bg-card)',
                          overflow: 'hidden',
                        }
                      : { position: 'relative', width: '100%', height: '100%' }
                  }
                >
                  <Image
                    src={displayAvatar}
                    alt="Avatar"
                    unoptimized
                    fill
                    style={
                      displayAvatar === '/avatar.png'
                        ? { objectFit: 'contain', padding: '8px' }
                        : { objectFit: 'cover' }
                    }
                    className={displayAvatar === '/avatar.png' ? '' : profileStyles.avatarImage}
                  />
                </div>
              </div>

              <div className={profileStyles.profileIdentity}>
                <h2 className={profileStyles.displayName}>{displayName}</h2>
                <p className={profileStyles.emailText}>{displayEmail}</p>
                <div className={profileStyles.badgeRow}>
                  <span className={profileStyles.roleBadge}>
                    {displayEmail === 'admin@speanut.com' || displayEmail === '111111@speanut.com'
                      ? 'Admin'
                      : 'Gia sư / Trợ giảng'}
                  </span>
                  {envReady && (
                    <span
                      className={`${profileStyles.deviceBadge} ${
                        isStandalone ? profileStyles.deviceBadgeApp : ''
                      }`}
                      title={`Thiết bị hiện tại: ${modeLabel}`}
                    >
                      {isStandalone ? (
                        <CheckCircle2 size={11} />
                      ) : isMobile ? (
                        <Smartphone size={11} />
                      ) : (
                        <Monitor size={11} />
                      )}
                      {modeLabel}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <ProfileIncomeChart
            bundle={calendarBundle}
            extraIncomes={extraIncomes}
            loading={(calendarLoading || extraIncomesLoading) && calendarBundle.classes.length === 0}
          />

          <div className={profileStyles.actionsCard}>
            {envReady && !isStandalone && (
              <button
                type="button"
                onClick={handleInstallAppClick}
                className={profileStyles.installAppBtn}
              >
                <Download size={18} />
                {canPromptInstall
                  ? 'Cài SPeanut ra màn hình chính'
                  : 'Hướng dẫn cài SPeanut như App'}
              </button>
            )}

            {envReady && isStandalone && (
              <div className={profileStyles.appActiveBanner}>
                <CheckCircle2 size={17} />
                <span>Đang dùng SPeanut ở chế độ Ứng dụng ({modeLabel})</span>
              </div>
            )}

            <button
              type="button"
              onClick={() => setIsAiModalOpen(true)}
              className={profileStyles.guideBtn}
            >
              <Sparkles size={18} />
              Trợ lý Peanut AI (9Router)
            </button>

            <button
              type="button"
              onClick={() => setIsGuideModalOpen(true)}
              className={profileStyles.guideBtn}
            >
              <HelpCircle size={18} />
              Hướng dẫn sử dụng
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              className={profileStyles.signOutBtn}
            >
              <LogOut size={18} />
              Đăng xuất tài khoản
            </button>
          </div>

          <div
            style={{
              textAlign: 'center',
              fontSize: '12px',
              color: 'var(--text-muted, #94a3b8)',
              marginTop: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '4px',
              opacity: 0.85,
            }}
          >
            <div>© {new Date().getFullYear()} SPeanut. All rights reserved.</div>
            <div style={{ display: 'flex', justifyContent: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <Link
                href="/privacy"
                style={{ color: 'var(--primary, #735BF2)', textDecoration: 'none', fontWeight: 600 }}
              >
                Chính sách bảo mật
              </Link>
              <span>•</span>
              <Link
                href="/terms"
                style={{ color: 'var(--primary, #735BF2)', textDecoration: 'none', fontWeight: 600 }}
              >
                Điều khoản dịch vụ
              </Link>
            </div>
          </div>

          {isEditModalOpen && (
            <ProfileEditModal
              avatar={avatar}
              setAvatar={setAvatar}
              fullName={fullName}
              setFullName={setFullName}
              email={email}
              bankBrand={bankBrand}
              setBankBrand={setBankBrand}
              bankNumber={bankNumber}
              setBankNumber={setBankNumber}
              bankOwner={bankOwner}
              setBankOwner={setBankOwner}
              qrCode={qrCode}
              setQrCode={setQrCode}
              saving={saving}
              onSaveProfile={handleSaveProfile}
              onClose={() => setIsEditModalOpen(false)}
            />
          )}

          <GuideModal
            isOpen={isGuideModalOpen}
            onClose={() => setIsGuideModalOpen(false)}
          />

          <PwaInstallModal
            isOpen={isPwaModalOpen}
            onClose={() => setIsPwaModalOpen(false)}
          />

          <AiAssistant
            isOpen={isAiModalOpen}
            onClose={() => setIsAiModalOpen(false)}
          />
        </>
      )}

      {showToast && (
        <div
          className={profileStyles.toast}
          style={toastMessage.includes('Lỗi') ? { backgroundColor: '#FF3B30' } : {}}
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
