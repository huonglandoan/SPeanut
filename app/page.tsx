import type { Metadata } from 'next';
import Link from 'next/link';
import { CalendarSync, CheckCircle2, Clock, ShieldCheck, Wallet } from 'lucide-react';
import PublicHeader from './components/public/PublicHeader';
import LandingCtaActions from './components/public/LandingCtaActions';
import styles from './styles/PublicPages.module.css';

export const metadata: Metadata = {
  title: 'SPeanut — Quản Lý Lịch Dạy, Tính Lương Gia Sư Tự Động & Đồng Bộ Google Calendar',
  description:
    'SPeanut giúp gia sư và trợ giảng quản lý lớp học lặp lại theo tháng, tự động tính lương chính xác từng giai đoạn đổi giá và đồng bộ lịch dạy lên Google Calendar.',
  alternates: {
    canonical: 'https://s-peanut.vercel.app',
  },
};

export default function LandingPage() {
  return (
    <div className={styles.pageShell}>
      <PublicHeader activePath="/" />

      <main className={styles.mainContainer}>
        <section className={styles.heroSection}>
          <span className={styles.badge}>
            <CheckCircle2 size={15} />
            Công cụ dành riêng cho Gia sư &amp; Trợ giảng
          </span>

          <h1 className={styles.heroTitle}>
            SPeanut — Quản Lý Lịch Dạy &amp; Tính Lương Gia Sư Tự Động
          </h1>

          <p className={styles.heroSubtitle}>
            Quản lý lớp học cố định lặp lại qua từng tháng, tự động bóc tách bảng lương minh bạch khi
            tăng lương hoặc đổi lịch giữa tháng, và đồng bộ lịch buổi dạy trực tiếp lên Google
            Calendar chỉ với một lần bấm.
          </p>

          <LandingCtaActions />
        </section>

        <section className={styles.sectionBlock} aria-labelledby="features-heading">
          <h2 id="features-heading" className={styles.sectionHeading}>
            Tính năng nổi bật dành cho gia sư &amp; trợ giảng
          </h2>
          <p className={styles.sectionLead}>
            Thiết kế tối giản trên cả điện thoại lẫn máy tính — giữ nguyên vẹn lịch sử lương các tháng
            trước ngay cả khi lớp học thay đổi lịch dạy hoặc mức thù lao.
          </p>

          <div className={styles.featureGrid}>
            <article className={styles.featureCard}>
              <div className={styles.featureIconWrap}>
                <Wallet size={20} />
              </div>
              <h3 className={styles.featureTitle}>Tính lương gia sư tự động</h3>
              <p className={styles.featureDesc}>
                Tự động tổng hợp số buổi đã dạy, buổi nghỉ (OFF), buổi dạy bù (EXTRA) và khoản thu
                thêm theo từng tháng; hỗ trợ xem trước dự tính lương các tháng tiếp theo.
              </p>
            </article>

            <article className={styles.featureCard}>
              <div className={styles.featureIconWrap}>
                <Clock size={20} />
              </div>
              <h3 className={styles.featureTitle}>Bảo toàn lịch sử khi đổi giá &amp; đổi lịch</h3>
              <p className={styles.featureDesc}>
                Khi lớp tăng thù lao hoặc đổi thứ/giờ dạy từ một ngày hiệu lực bất kỳ, hệ thống tự cắt
                giai đoạn cũ và giữ nguyên 100% số liệu lương tháng trước.
              </p>
            </article>

            <article className={styles.featureCard}>
              <div className={styles.featureIconWrap}>
                <CalendarSync size={20} />
              </div>
              <h3 className={styles.featureTitle}>Đồng bộ Google Calendar tối giản</h3>
              <p className={styles.featureDesc}>
                Đẩy nhanh lịch buổi dạy hàng tháng sang Google Calendar với màu sắc phân biệt ca dạy
                thường, dạy bù và buổi đã báo nghỉ.
              </p>
            </article>

            <article className={styles.featureCard}>
              <div className={styles.featureIconWrap}>
                <ShieldCheck size={20} />
              </div>
              <h3 className={styles.featureTitle}>Quyền truy cập tối thiểu &amp; bảo mật</h3>
              <p className={styles.featureDesc}>
                Chỉ sử dụng quyền{' '}
                <span className={styles.codePill}>calendar.events</span> khi bạn bấm đồng bộ; không
                chia sẻ hay bán dữ liệu cá nhân cho bên thứ ba.
              </p>
            </article>
          </div>
        </section>

        <section className={styles.infoBanner} aria-labelledby="transparency-heading">
          <h2 id="transparency-heading" className={styles.sectionHeading} style={{ marginBottom: 4 }}>
            Minh bạch quyền dữ liệu Google (Google OAuth Disclosure)
          </h2>
          <p className={styles.featureDesc}>
            SPeanut chỉ sử dụng thông tin tài khoản Google cơ bản để đăng nhập và chỉ yêu cầu quyền{' '}
            <span className={styles.codePill}>https://www.googleapis.com/auth/calendar.events</span> để
            tạo/cập nhật sự kiện buổi dạy <code>[SPeanut]</code> theo yêu cầu của bạn. Toàn bộ việc sử
            dụng dữ liệu từ Google APIs tuân thủ nghiêm ngặt Chính sách Dữ liệu Người dùng của Google API
            (bao gồm yêu cầu <strong>Limited Use</strong> — không bán, không quảng cáo, không dùng cho
            huấn luyện AI). Xem chi tiết tại{' '}
            <Link href="/privacy" className={styles.inlineLink}>
              Chính sách bảo mật (/privacy)
            </Link>{' '}
            và{' '}
            <Link href="/terms" className={styles.inlineLink}>
              Điều khoản dịch vụ (/terms)
            </Link>
            .
          </p>
        </section>
      </main>

      <footer className={styles.publicFooter}>
        <div className={styles.publicFooterInner}>
          <span>© {new Date().getFullYear()} SPeanut · https://s-peanut.vercel.app</span>
          <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap' }}>
            <Link href="/privacy" className={styles.inlineLink}>
              Chính sách bảo mật (Privacy)
            </Link>
            <Link href="/terms" className={styles.inlineLink}>
              Điều khoản (Terms)
            </Link>
            <Link href="/login" className={styles.inlineLink}>
              Đăng nhập
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
