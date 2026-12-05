'use client';

import { useState, useSyncExternalStore } from 'react';
import Image from 'next/image';
import { Download, MoreVertical, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import styles from './PwaInstall.module.css';
import { useDeviceEnvironment } from './useDeviceEnvironment';

const DISMISS_STORAGE_KEY = 'speanut_pwa_banner_dismissed_at';
const DISMISS_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const emptySubscribe = () => () => {};

function isBannerDismissedRecently(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    const raw = window.localStorage.getItem(DISMISS_STORAGE_KEY);
    if (!raw) return false;
    const timestamp = Number(raw);
    if (!Number.isFinite(timestamp)) return false;
    return Date.now() - timestamp < DISMISS_TTL_MS;
  } catch {
    return false;
  }
}

interface PwaInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function PwaInstallModal({ isOpen, onClose }: PwaInstallModalProps) {
  const { os, canPromptInstall, promptInstall } = useDeviceEnvironment();
  const [installing, setInstalling] = useState(false);

  if (!isOpen) return null;

  const handleDirectInstall = async () => {
    setInstalling(true);
    const outcome = await promptInstall();
    setInstalling(false);
    if (outcome === 'accepted') {
      onClose();
    }
  };

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="pwa-install-title"
      onClick={(e) => e.target === e.currentTarget && onClose()}
    >
      <div className={styles.sheet}>
        <div className={styles.grabHandle} aria-hidden="true" />

        <div className={styles.sheetHeader}>
          <div className={styles.sheetTitleWrap}>
            <Image
              src="/icon-96x96.png"
              alt="SPeanut"
              width={40}
              height={40}
              unoptimized
              className={styles.bannerIcon}
            />
            <div>
              <h3 id="pwa-install-title" className={styles.sheetTitle}>
                Cài SPeanut ra màn hình chính
              </h3>
              <p className={styles.sheetSubtitle}>Mở toàn màn hình, thao tác gọn như App thật</p>
            </div>
          </div>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Đóng hướng dẫn cài ứng dụng"
          >
            <X size={18} />
          </button>
        </div>

        {canPromptInstall ? (
          <>
            <div className={styles.tipBox}>
              Trình duyệt của bạn hỗ trợ cài đặt nhanh chỉ với <strong>1 chạm</strong>. Biểu tượng
              SPeanut sẽ xuất hiện trực tiếp trên màn hình chính mà không tốn dung lượng bộ nhớ.
            </div>
            <button
              type="button"
              className={styles.primaryActionBtn}
              onClick={handleDirectInstall}
              disabled={installing}
            >
              <Download size={18} />
              {installing ? 'Đang mở hộp cài đặt...' : 'Cài đặt ứng dụng SPeanut'}
            </button>
          </>
        ) : os === 'ios' ? (
          <>
            <ol className={styles.stepList}>
              <li className={styles.stepItem}>
                <span className={styles.stepNumber}>1</span>
                <div className={styles.stepText}>
                  Mở SPeanut bằng trình duyệt <strong>Safari</strong>, sau đó bấm nút{' '}
                  <strong>Chia sẻ</strong>{' '}
                  <Share
                    size={14}
                    style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--primary)' }}
                  />{' '}
                  ở thanh dưới cùng.
                </div>
              </li>
              <li className={styles.stepItem}>
                <span className={styles.stepNumber}>2</span>
                <div className={styles.stepText}>
                  Cuộn xuống chọn <strong>Thêm vào MH chính</strong>{' '}
                  <PlusSquare
                    size={14}
                    style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--primary)' }}
                  />
                  .
                </div>
              </li>
              <li className={styles.stepItem}>
                <span className={styles.stepNumber}>3</span>
                <div className={styles.stepText}>
                  Bấm <strong>Thêm</strong> ở góc phải trên cùng — biểu tượng SPeanut sẽ nằm gọn
                  trên màn hình chính của iPhone.
                </div>
              </li>
            </ol>
            <div className={styles.tipBox}>
              Mẹo nhỏ: Nếu bạn đang mở link từ Zalo/Messenger, hãy bấm góc phải chọn{' '}
              <strong>Mở bằng Safari</strong> trước khi cài nhé.
            </div>
            <button type="button" className={styles.primaryActionBtn} onClick={onClose}>
              Đã hiểu
            </button>
          </>
        ) : os === 'android' ? (
          <>
            <ol className={styles.stepList}>
              <li className={styles.stepItem}>
                <span className={styles.stepNumber}>1</span>
                <div className={styles.stepText}>
                  Mở SPeanut bằng <strong>Chrome</strong>, rồi bấm biểu tượng menu{' '}
                  <MoreVertical
                    size={14}
                    style={{ display: 'inline', verticalAlign: '-2px', color: 'var(--primary)' }}
                  />{' '}
                  ở góc trên bên phải.
                </div>
              </li>
              <li className={styles.stepItem}>
                <span className={styles.stepNumber}>2</span>
                <div className={styles.stepText}>
                  Chọn <strong>Thêm vào màn hình chính</strong> hoặc{' '}
                  <strong>Cài đặt ứng dụng</strong>.
                </div>
              </li>
              <li className={styles.stepItem}>
                <span className={styles.stepNumber}>3</span>
                <div className={styles.stepText}>
                  Xác nhận <strong>Cài đặt / Thêm</strong> để mở SPeanut toàn màn hình như App.
                </div>
              </li>
            </ol>
            <button type="button" className={styles.primaryActionBtn} onClick={onClose}>
              Đã hiểu
            </button>
          </>
        ) : (
          <>
            <div className={styles.tipBox}>
              Trên máy tính dùng <strong>Chrome</strong> hoặc <strong>Edge</strong>, hãy bấm biểu
              tượng <strong>Cài đặt ứng dụng</strong> (hình màn hình có mũi tên tải xuống) ở bên
              phải thanh địa chỉ để ghim SPeanut thành cửa sổ riêng.
            </div>
            <button type="button" className={styles.primaryActionBtn} onClick={onClose}>
              Đóng
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function PwaInstallBanner() {
  const { ready, mode, canPromptInstall, promptInstall } = useDeviceEnvironment();
  const initiallyDismissed = useSyncExternalStore(
    emptySubscribe,
    isBannerDismissedRecently,
    () => true
  );
  const [dismissedInSession, setDismissedInSession] = useState(false);
  const [isGuideOpen, setIsGuideOpen] = useState(false);

  const handleDismiss = () => {
    setDismissedInSession(true);
    try {
      window.localStorage.setItem(DISMISS_STORAGE_KEY, String(Date.now()));
    } catch {}
  };

  const handleInstallClick = async () => {
    if (canPromptInstall) {
      const outcome = await promptInstall();
      if (outcome === 'unavailable') {
        setIsGuideOpen(true);
      }
      return;
    }
    setIsGuideOpen(true);
  };

  // Chỉ hiện banner gọn khi người dùng đang mở trên trình duyệt điện thoại và chưa cài thành App.
  if (!ready || mode !== 'mobile_web' || initiallyDismissed || dismissedInSession) {
    return null;
  }

  return (
    <>
      <div className={styles.banner} role="region" aria-label="Cài đặt ứng dụng SPeanut">
        <Image
          src="/icon-96x96.png"
          alt="SPeanut"
          width={38}
          height={38}
          unoptimized
          className={styles.bannerIcon}
        />
        <div className={styles.bannerBody}>
          <span className={styles.bannerTitle}>Cài SPeanut như App</span>
          <span className={styles.bannerDesc}>Mở toàn màn hình, mượt & chắc tay hơn</span>
        </div>
        <div className={styles.bannerActions}>
          <button type="button" className={styles.installBtn} onClick={handleInstallClick}>
            {canPromptInstall ? <Download size={13} /> : <Smartphone size={13} />}
            {canPromptInstall ? 'Cài ngay' : 'Cài App'}
          </button>
          <button
            type="button"
            className={styles.dismissBtn}
            onClick={handleDismiss}
            aria-label="Ẩn gợi ý cài ứng dụng"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      <PwaInstallModal isOpen={isGuideOpen} onClose={() => setIsGuideOpen(false)} />
    </>
  );
}
