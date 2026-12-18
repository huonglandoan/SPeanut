'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import styles from '../styles/Login.module.css';

interface GoogleCredentialResponse {
  credential?: string;
}

interface GoogleIdApi {
  initialize: (config: {
    client_id: string;
    callback: (response: GoogleCredentialResponse) => void | Promise<void>;
    nonce?: string;
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    ux_mode?: 'popup' | 'redirect';
    itp_support?: boolean;
    use_fedcm_for_prompt?: boolean;
  }) => void;
  renderButton: (
    parent: HTMLElement,
    options: {
      type?: 'standard' | 'icon';
      theme?: 'outline' | 'filled_blue' | 'filled_black';
      size?: 'large' | 'medium' | 'small';
      text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
      shape?: 'rectangular' | 'pill' | 'circle' | 'square';
      logo_alignment?: 'left' | 'center';
      width?: number;
      locale?: string;
    }
  ) => void;
}

interface GoogleIdentityWindow extends Window {
  google?: {
    accounts?: {
      id?: GoogleIdApi;
    };
  };
}

const DEFAULT_GOOGLE_CLIENT_ID =
  '490251554328-71bb9ku77s4vp5eg58mk1t4m72ocpfn2.apps.googleusercontent.com';

function resolveRedirectPath(email?: string | null): '/admin' | '/dashboard' {
  return email === 'admin@speanut.com' || email === '111111@speanut.com' ? '/admin' : '/dashboard';
}

async function createNoncePair(): Promise<{ rawNonce?: string; hashedNonce?: string }> {
  if (typeof window === 'undefined' || !window.crypto?.getRandomValues || !window.crypto?.subtle) {
    return {};
  }
  const bytes = new Uint8Array(24);
  window.crypto.getRandomValues(bytes);
  const rawNonce = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  const digest = await window.crypto.subtle.digest('SHA-256', new TextEncoder().encode(rawNonce));
  const hashedNonce = Array.from(new Uint8Array(digest), (b) =>
    b.toString(16).padStart(2, '0')
  ).join('');
  return { rawNonce, hashedNonce };
}

function getInitialLoginParams(): {
  error: string | null;
  demoRole: 'user' | 'admin' | null;
} {
  if (typeof window === 'undefined') return { error: null, demoRole: null };
  const params = new URLSearchParams(window.location.search);
  const urlError = params.get('error');
  if (urlError) {
    return {
      error:
        urlError === 'Google auth failed'
          ? 'Đăng nhập Google thất bại hoặc bị hủy.'
          : urlError,
      demoRole: null,
    };
  }
  const demo = params.get('demo');
  if (demo === 'admin' || demo === 'user') {
    return { error: null, demoRole: demo };
  }
  return { error: null, demoRole: null };
}

export default function LoginPage() {
  const router = useRouter();
  const [initial] = useState(getInitialLoginParams);
  const [loading, setLoading] = useState(Boolean(initial.demoRole));
  const [gisStatus, setGisStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [renderTick, setRenderTick] = useState(0);
  const [error, setError] = useState<string | null>(initial.error);
  const [success, setSuccess] = useState<string | null>(null);
  const googleBtnRef = useRef<HTMLDivElement | null>(null);

  // Prefetch sẵn Dashboard & chuyển thẳng vào app nếu phiên đăng nhập vẫn còn hiệu lực.
  useEffect(() => {
    router.prefetch('/dashboard');
    if (initial.demoRole === 'admin') {
      router.prefetch('/admin');
    }

    if (initial.demoRole || initial.error) return;
    let active = true;

    supabase.auth
      .getSession()
      .then(
        ({
          data: { session },
        }: {
          data: { session: { user?: { email?: string | null } } | null };
        }) => {
          if (!active || !session?.user) return;
          router.replace(resolveRedirectPath(session.user.email));
        }
      )
      .catch(() => {});

    return () => {
      active = false;
    };
  }, [initial.demoRole, initial.error, router]);

  useEffect(() => {
    let active = true;
    const gw = window as GoogleIdentityWindow;
    // Khởi tạo sẵn cặp nonce song song với việc tải script GIS để tiết kiệm độ trễ.
    const noncePromise = createNoncePair();

    const initAndRender = async () => {
      const googleId = gw.google?.accounts?.id;
      const container = googleBtnRef.current;
      if (!googleId || !container) return;

      const clientId =
        localStorage.getItem('speanut_config_google_client_id') ||
        process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
        DEFAULT_GOOGLE_CLIENT_ID;

      const { rawNonce, hashedNonce } = await noncePromise;
      if (!active || !googleBtnRef.current) return;

      googleId.initialize({
        client_id: clientId,
        ...(hashedNonce ? { nonce: hashedNonce } : {}),
        auto_select: false,
        cancel_on_tap_outside: true,
        ux_mode: 'popup',
        itp_support: true,
        use_fedcm_for_prompt: true,
        callback: async (response) => {
          if (!response.credential) {
            setError('Không nhận được mã xác thực từ Google. Vui lòng thử lại.');
            return;
          }
          setError(null);
          setSuccess('Đang xác thực tài khoản...');
          setLoading(true);
          try {
            const authRes = await fetch('/api/auth/google', {
              method: 'POST',
              credentials: 'same-origin',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                token: response.credential,
                ...(rawNonce ? { nonce: rawNonce } : {}),
              }),
            });
            const authData = await authRes.json().catch(() => ({}));
            if (!authRes.ok) {
              throw new Error(authData?.error || 'Lỗi đăng nhập bằng Google.');
            }

            const redirectTarget =
              authData?.redirectUrl || resolveRedirectPath(authData?.user?.email);
            setSuccess('Đăng nhập thành công! Đang vào SPeanut...');
            // Chuyển trang SPA tức thì sau khi server đã thiết lập cookie phiên đăng nhập.
            router.replace(redirectTarget);
          } catch (err: unknown) {
            setSuccess(null);
            setError(err instanceof Error ? err.message : 'Lỗi đăng nhập bằng Google.');
            setLoading(false);
            setRenderTick((n) => n + 1);
          }
        },
      });

      const isDark = document.documentElement.classList.contains('dark');
      const parentWidth = container.parentElement?.clientWidth || 300;
      const buttonWidth = Math.min(310, Math.max(240, parentWidth - 20));
      container.innerHTML = '';
      googleId.renderButton(container, {
        type: 'standard',
        theme: isDark ? 'filled_black' : 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'pill',
        logo_alignment: 'center',
        locale: 'vi',
        width: buttonWidth,
      });
      setGisStatus('ready');
    };

    const handleLoaded = () => {
      void initAndRender();
    };

    if (gw.google?.accounts?.id) {
      handleLoaded();
      return () => {
        active = false;
      };
    }

    let script = document.querySelector<HTMLScriptElement>(
      'script[src="https://accounts.google.com/gsi/client"]'
    );
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://accounts.google.com/gsi/client';
      script.async = true;
      script.defer = true;
      document.head.appendChild(script);
    }

    const handleError = () => {
      if (active) setGisStatus('error');
    };

    script.addEventListener('load', handleLoaded);
    script.addEventListener('error', handleError);

    return () => {
      active = false;
      script?.removeEventListener('load', handleLoaded);
      script?.removeEventListener('error', handleError);
    };
  }, [renderTick, router]);

  useEffect(() => {
    const role = initial.demoRole;
    if (!role) return;
    let active = true;

    async function runSilentDemoLogin(targetRole: 'user' | 'admin') {
      try {
        const res = await fetch('/api/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: targetRole === 'admin' ? 'admin' : 'demo' }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Không thể khởi tạo phiên đăng nhập.');
        if (!active) return;

        setSuccess(
          `Đang chuyển hướng sang ${targetRole === 'admin' ? 'Quản Trị Viên' : 'SPeanut'}...`
        );
        router.replace(data.redirectUrl || (targetRole === 'admin' ? '/admin' : '/dashboard'));
      } catch (err: unknown) {
        if (!active) return;
        setError(err instanceof Error ? err.message : 'Lỗi đăng nhập.');
        setLoading(false);
      }
    }

    runSilentDemoLogin(role);
    return () => {
      active = false;
    };
  }, [initial.demoRole, router]);

  const handleToggleTheme = (mode: 'light' | 'dark') => {
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
    setRenderTick((n) => n + 1);
  };

  return (
    <div className="page-centered">
      <div className={styles.authCard}>
        <h1
          className="sr-only"
          style={{
            position: 'absolute',
            width: '1px',
            height: '1px',
            padding: 0,
            margin: '-1px',
            overflow: 'hidden',
            clip: 'rect(0, 0, 0, 0)',
            whiteSpace: 'nowrap',
            borderWidth: 0,
          }}
        >
          SPeanut - Hệ Thống Quản Lý Lương &amp; Lịch Làm Trợ Giảng
        </h1>

        <div className={styles.switchContainer}>
          <div className={styles.slider} />
          <button
            type="button"
            className={styles.switchBtn}
            onClick={() => handleToggleTheme('light')}
          >
            ☀️
          </button>
          <button
            type="button"
            className={styles.switchBtn}
            onClick={() => handleToggleTheme('dark')}
          >
            🌙
          </button>
        </div>

        <p className={styles.authTitle}>Đăng nhập</p>

        {error && <div className={styles.feedbackError}>{error}</div>}
        {success && <div className={styles.feedbackSuccess}>{success}</div>}

        <div
          ref={googleBtnRef}
          style={{
            display: !loading && gisStatus === 'ready' ? 'flex' : 'none',
            justifyContent: 'center',
            width: '100%',
            marginTop: '8px',
            minHeight: '44px',
          }}
        />

        {(loading || gisStatus !== 'ready') && (
          <button
            type="button"
            disabled
            className={styles.buttonGoogle}
            style={{ marginTop: '8px' }}
          >
            {loading
              ? 'Đang xác thực với Google...'
              : gisStatus === 'error'
                ? 'Không tải được nút Google (Kiểm tra AdBlock/mạng)'
                : 'Đang tải nút Google...'}
          </button>
        )}

        <div
          style={{
            marginTop: '24px',
            paddingTop: '16px',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'center',
            gap: '14px',
            flexWrap: 'wrap',
            fontSize: '0.82rem',
            color: 'var(--muted-foreground)',
          }}
        >
          <Link href="/" style={{ color: 'inherit', textDecoration: 'none' }}>
            Trang chủ
          </Link>
          <span>•</span>
          <Link href="/privacy" style={{ color: 'inherit', textDecoration: 'none' }}>
            Chính sách bảo mật
          </Link>
          <span>•</span>
          <Link href="/terms" style={{ color: 'inherit', textDecoration: 'none' }}>
            Điều khoản
          </Link>
        </div>
      </div>
    </div>
  );
}
