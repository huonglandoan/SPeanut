'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import styles from '../styles/Login.module.css';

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
  const [initial] = useState(getInitialLoginParams);
  const [loading, setLoading] = useState(Boolean(initial.demoRole));
  const [error, setError] = useState<string | null>(initial.error);
  const [success, setSuccess] = useState<string | null>(null);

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
        window.location.href = data.redirectUrl || (targetRole === 'admin' ? '/admin' : '/dashboard');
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
  }, [initial.demoRole]);

  const handleToggleTheme = (mode: 'light' | 'dark') => {
    if (mode === 'dark') {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setSuccess(null);
    setLoading(true);
    try {
      const { error: oauthErr } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback`,
          queryParams: {
            prompt: 'select_account',
          },
          scopes: 'email profile',
        },
      });
      if (oauthErr) throw oauthErr;
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Lỗi đăng nhập bằng Google.');
      setLoading(false);
    }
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

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          className={styles.buttonGoogle}
          style={{ marginTop: '8px' }}
        >
          <svg className={styles.googleIcon} viewBox="0 0 24 24" width="20" height="20">
            <path
              fill="#EA4335"
              d="M12 5.04c1.62 0 3.08.56 4.22 1.64l3.15-3.15C17.45 1.67 14.94 1 12 1 7.35 1 3.4 3.65 1.45 7.5l3.8 2.95C6.15 7.42 8.87 5.04 12 5.04z"
            />
            <path
              fill="#4285F4"
              d="M23.49 12.27c0-.81-.07-1.59-.2-2.36H12v4.51h6.46c-.28 1.47-1.11 2.72-2.36 3.56l3.66 2.84c2.14-1.97 3.73-4.87 3.73-8.55z"
            />
            <path
              fill="#FBBC05"
              d="M5.25 14.5c-.24-.72-.38-1.5-.38-2.3s.14-1.58.38-2.3L1.45 7.5C.52 9.35 0 11.4 0 13.6c0 2.2.52 4.25 1.45 6.1l3.8-2.95-.08-.25z"
            />
            <path
              fill="#34A853"
              d="M12 23c3.24 0 5.97-1.07 7.96-2.91l-3.66-2.84c-1.01.67-2.3 1.07-4.3 1.07-3.13 0-5.85-2.38-6.75-5.41L1.45 16.5C3.4 20.35 7.35 23 12 23z"
            />
          </svg>
          {loading ? 'Đang chuyển sang Google...' : 'Tiếp tục với Google'}
        </button>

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
