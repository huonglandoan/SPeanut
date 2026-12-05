import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import './globals.css';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});


// ===== Viewport: Fix màn hình mobile, không bị zoom/kéo tùm lum =====
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,        // Khoá zoom bằng gesture (pinch-to-zoom)
  userScalable: false,    // Tắt hoàn toàn user zoom
  viewportFit: 'cover',   // Tận dụng toàn bộ màn hình kể cả safe area (notch, home bar)
  interactiveWidget: 'resizes-content', // Bàn phím ảo không đẩy layout lên
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f8fafc' },
    { media: '(prefers-color-scheme: dark)', color: '#0b0f19' },
  ],
};

export const metadata: Metadata = {
  metadataBase: new URL('https://s-peanut.vercel.app'),
  title: 'SPeanut - Quản Lý Lịch Dạy, Tính Lương Gia Sư & Trợ Giảng Tự Động',
  description:
    'SPeanut giúp gia sư và trợ giảng quản lý lớp học lặp lại theo tháng, tính lương tự động theo từng giai đoạn thay đổi và đồng bộ lịch buổi dạy lên Google Calendar.',
  keywords: [
    'SPeanut',
    'speanut',
    's peanut',
    's-peanut',
    'speanut app',
    'speanut vercel',
    'gia sư',
    'quản lý lịch dạy gia sư',
    'tính lương gia sư',
    'trợ giảng',
    'quản lý trợ giảng',
    'tính lương trợ giảng',
    'đồng bộ google calendar',
    'quản lý lịch dạy',
    'tính thù lao',
    'ứng dụng tính lương gia sư',
  ],
  alternates: {
    canonical: 'https://s-peanut.vercel.app',
  },
  // Google Search Console: thay hoặc dán mã xác minh google-site-verification tại đây
  verification: {
    google: 'iKSo11LSHwVvfo3_xI0-jJ3b9uF1Lwl-Y9S1hX0Doks',
  },
  manifest: '/manifest.json',
  icons: {
    icon: [{ url: '/peanut.png', type: 'image/png' }],
    shortcut: '/peanut.png',
    apple: [
      { url: '/icon-120x120.png', sizes: '120x120', type: 'image/png' },
      { url: '/icon-152x152.png', sizes: '152x152', type: 'image/png' },
      { url: '/icon-167x167.png', sizes: '167x167', type: 'image/png' },
      { url: '/icon-180x180.png', sizes: '180x180', type: 'image/png' },
    ],
  },
  openGraph: {
    title: 'SPeanut - Quản Lý Lịch Dạy & Tính Lương Gia Sư Tự Động',
    description:
      'Quản lý lớp học, tính lương gia sư/trợ giảng tự động theo giai đoạn và đồng bộ sự kiện buổi dạy lên Google Calendar.',
    url: 'https://s-peanut.vercel.app',
    siteName: 'SPeanut',
    images: [
      {
        url: 'https://s-peanut.vercel.app/og-image.png',
        width: 1200,
        height: 630,
        alt: 'SPeanut - Quản lý lương và lịch dạy gia sư',
      },
    ],
    locale: 'vi_VN',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'SPeanut - Quản Lý Lịch Dạy & Tính Lương Gia Sư Tự Động',
    description:
      'Quản lý lớp học, tính lương gia sư/trợ giảng tự động theo giai đoạn và đồng bộ Google Calendar.',
    images: ['https://s-peanut.vercel.app/og-image.png'],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="vi" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        {/* Preconnect sớm giúp Google Sign-In & Supabase phản hồi nhanh hơn trên mobile */}
        <link rel="preconnect" href="https://accounts.google.com" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://accounts.google.com" />
        {process.env.NEXT_PUBLIC_SUPABASE_URL && (
          <>
            <link
              rel="preconnect"
              href={process.env.NEXT_PUBLIC_SUPABASE_URL}
              crossOrigin="anonymous"
            />
            <link rel="dns-prefetch" href={process.env.NEXT_PUBLIC_SUPABASE_URL} />
          </>
        )}

        {/* Windows Tile & PWA Meta */}
        <meta name="msapplication-TileImage" content="/icon-144x144.png" />
        <meta name="msapplication-TileColor" content="#735BF2" />
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="default" />
        <meta name="apple-mobile-web-app-title" content="SPeanut" />

        {/* Structured Data (Schema.org JSON-LD) */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@graph': [
                {
                  '@type': 'WebSite',
                  '@id': 'https://s-peanut.vercel.app/#website',
                  url: 'https://s-peanut.vercel.app',
                  name: 'SPeanut',
                  alternateName: ['speanut', 's peanut', 's-peanut', 'SPeanut App'],
                  description:
                    'Ứng dụng quản lý lịch dạy, tính lương gia sư tự động và đồng bộ Google Calendar.',
                  inLanguage: 'vi-VN',
                },
                {
                  '@type': 'SoftwareApplication',
                  '@id': 'https://s-peanut.vercel.app/#application',
                  name: 'SPeanut',
                  alternateName: 'SPeanut - Quản lý lương & lịch dạy gia sư',
                  operatingSystem: 'All',
                  applicationCategory: 'BusinessApplication',
                  url: 'https://s-peanut.vercel.app',
                  description:
                    'Phần mềm quản lý lớp học, tính lương gia sư/trợ giảng tự động và đồng bộ lịch dạy lên Google Calendar.',
                  offers: {
                    '@type': 'Offer',
                    price: '0',
                    priceCurrency: 'VND',
                  },
                },
              ],
            }),
          }}
        />

        <script
          dangerouslySetInnerHTML={{
            __html: `
              (function() {
                try {
                  var theme = localStorage.getItem('theme');
                  if (theme === 'dark') {
                    document.documentElement.classList.add('dark');
                  } else {
                    document.documentElement.classList.remove('dark');
                  }
                } catch (e) {}
              })();
            `,
          }}
        />
      </head>
      <body className="app-body min-h-screen bg-slate-50 text-slate-900">{children}</body>
    </html>
  );
}
