// @/lib/supabase.ts
import { createBrowserClient } from '@supabase/ssr';

// URL và Key thật từ env vars (luôn có sẵn, không dùng placeholder)
const ENV_URL = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const ENV_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

type BrowserSupabaseClient = ReturnType<typeof createBrowserClient>;

// Khởi tạo client mặc định dùng env vars thật
const defaultSupabase: BrowserSupabaseClient | null = typeof window !== 'undefined'
  ? createBrowserClient(ENV_URL, ENV_KEY)
  : null;

// Hàm kiểm tra tính hợp lệ của Supabase Config tùy biến
function isValidSupabaseConfig(url: string | null, key: string | null): boolean {
  if (!url || !key) return false;
  const trimmedUrl = url.trim();
  const trimmedKey = key.trim();
  return (
    (trimmedUrl.startsWith('https://') || trimmedUrl.startsWith('http://')) &&
    trimmedKey.startsWith('eyJ') &&
    trimmedKey.split('.').length === 3
  );
}

// Cache cho custom client — chỉ tạo mới khi URL hoặc key thay đổi
let _cachedCustomClient: ReturnType<typeof createBrowserClient> | null = null;
let _cachedCustomUrl: string | null = null;
let _cachedCustomKey: string | null = null;

// Hàm lấy client đang hoạt động (tùy biến từ localStorage hoặc mặc định)
const getActiveClient = () => {
  if (typeof window !== 'undefined') {
    const customUrl = localStorage.getItem('speanut_config_supabase_url');
    const customAnonKey = localStorage.getItem('speanut_config_supabase_anon_key');
    if (isValidSupabaseConfig(customUrl, customAnonKey)) {
      // Tái sử dụng client cũ nếu URL và key không đổi
      if (
        _cachedCustomClient &&
        _cachedCustomUrl === customUrl &&
        _cachedCustomKey === customAnonKey
      ) {
        return _cachedCustomClient;
      }
      try {
        _cachedCustomClient = createBrowserClient(customUrl!.trim(), customAnonKey!.trim());
        _cachedCustomUrl = customUrl;
        _cachedCustomKey = customAnonKey;
        return _cachedCustomClient;
      } catch (e) {
        console.error("Lỗi khởi tạo custom Supabase client:", e);
      }
    }
  }
  return defaultSupabase;
};

// Export proxy để tất cả các component dùng import { supabase } from '@/lib/supabase' tự động sử dụng db động
export const supabase = new Proxy({} as BrowserSupabaseClient, {
  get(_target, prop) {
    const activeClient = getActiveClient();
    if (!activeClient) return undefined;
    const value = activeClient[prop as keyof BrowserSupabaseClient];
    if (typeof value === 'function') {
      return value.bind(activeClient);
    }
    return value;
  },
});

// Intercept fetch client-side để tự động đính kèm custom database headers vào các API routes gọi lên Next.js backend
if (typeof window !== 'undefined') {
  const originalFetch = window.fetch;
  window.fetch = async (input, init) => {
    const customUrl = localStorage.getItem('speanut_config_supabase_url');
    const customAnonKey = localStorage.getItem('speanut_config_supabase_anon_key');

    if (isValidSupabaseConfig(customUrl, customAnonKey)) {

      let urlStr = '';
      if (typeof input === 'string') {
        urlStr = input;
      } else if (input instanceof Request) {
        urlStr = input.url;
      } else if (input instanceof URL) {
        urlStr = input.toString();
      }

      const isSameOrigin = !urlStr || 
                           urlStr.startsWith('/') || 
                           urlStr.startsWith(window.location.origin) || 
                           !/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(urlStr);

      if (isSameOrigin) {
        init = init || {};
        let headersObj: Record<string, string> = {};

        if (init.headers) {
          if (init.headers instanceof Headers) {
            init.headers.forEach((value, key) => {
              headersObj[key] = value;
            });
          } else if (Array.isArray(init.headers)) {
            init.headers.forEach(([key, value]) => {
              headersObj[key] = value;
            });
          } else {
            headersObj = { ...init.headers } as Record<string, string>;
          }
        }

        headersObj['x-supabase-url'] = customUrl!;
        headersObj['x-supabase-anon-key'] = customAnonKey!;
        init.headers = headersObj;
      }
    }
    return originalFetch(input, init);
  };
}