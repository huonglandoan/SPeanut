import type { Metadata } from 'next';
import Link from 'next/link';
import PublicHeader from '../components/public/PublicHeader';
import styles from '../styles/PublicPages.module.css';

export const metadata: Metadata = {
  title: 'Điều khoản dịch vụ (Terms of Service) | SPeanut',
  description:
    'Điều khoản sử dụng ứng dụng SPeanut — quản lý lớp học, tính lương gia sư/trợ giảng và đồng bộ Google Calendar.',
  alternates: {
    canonical: 'https://s-peanut.vercel.app/terms',
  },
  openGraph: {
    title: 'Terms of Service | SPeanut',
    description:
      'Terms of Service for using SPeanut tutor payroll and Google Calendar sync application.',
    url: 'https://s-peanut.vercel.app/terms',
  },
};

export default function TermsOfServicePage() {
  return (
    <div className={styles.pageShell}>
      <PublicHeader activePath="/terms" />

      <main className={styles.mainContainer}>
        <article className={styles.legalCard}>
          <div>
            <span className={styles.badge}>Tiếng Việt &amp; English · Terms of Service</span>
            <h1 className={styles.legalTitle} style={{ marginTop: 12 }}>
              Điều Khoản Dịch Vụ / Terms of Service — SPeanut
            </h1>
            <p className={styles.legalMeta}>
              Cập nhật lần cuối / Last updated: 2026-12-03 · Tên miền chính thức: https://s-peanut.vercel.app
            </p>
          </div>

          <section className={styles.legalSection}>
            <h2>1. Phạm vi dịch vụ (Scope of Service)</h2>
            <p>
              <strong>Tiếng Việt:</strong> SPeanut cung cấp công cụ miễn phí hỗ trợ gia sư và trợ giảng ghi
              nhận lớp học, theo dõi lịch dạy theo tháng, tính lương tự động theo từng giai đoạn đơn giá
              và tùy chọn đồng bộ lịch buổi dạy lên Google Calendar cá nhân.
            </p>
            <p>
              <strong>English:</strong> SPeanut provides a utility for tutors and teaching assistants to
              organize classes, track monthly schedules, compute session-based payroll, and optionally sync
              teaching events to their personal Google Calendar.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>2. Trách nhiệm người dùng (User Responsibilities)</h2>
            <ul>
              <li>
                Người dùng tự chịu trách nhiệm về tính chính xác của thông tin lớp học, mức thù lao, ngày
                nghỉ/dạy bù và thông tin thanh toán cá nhân nhập vào tài khoản của mình.
              </li>
              <li>
                Không sử dụng ứng dụng vào mục đích spam Google Calendar API hoặc truy cập trái phép dữ
                liệu của người dùng khác.
              </li>
              <li>
                Users are responsible for verifying the accuracy of class schedules, session rates, and
                attendance overrides entered into their SPeanut account.
              </li>
            </ul>
          </section>

          <section className={styles.legalSection}>
            <h2>3. Tích hợp Google Calendar (Google Calendar Integration)</h2>
            <p>
              <strong>Tiếng Việt:</strong> Tính năng đồng bộ Google Calendar chỉ chạy khi bạn chủ động bấm
              nút &ldquo;Đồng bộ Google&rdquo; và cấp quyền{' '}
              <span className={styles.codePill}>https://www.googleapis.com/auth/calendar.events</span>. Bạn
              toàn quyền chỉnh sửa hoặc xóa các sự kiện đã tạo trên Google Calendar bất cứ lúc nào.
            </p>
            <p>
              <strong>English:</strong> Google Calendar synchronization only runs when explicitly triggered
              by you using the minimal{' '}
              <span className={styles.codePill}>https://www.googleapis.com/auth/calendar.events</span>{' '}
              scope. You retain full ownership and control over your Google Calendar events.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>4. Giới hạn trách nhiệm &amp; Bảo mật (Limitation &amp; Privacy)</h2>
            <p>
              SPeanut nỗ lực đảm bảo dữ liệu bảng lương và lịch dạy luôn ổn định, chính xác; tuy nhiên các
              con số mang tính công cụ hỗ trợ đối soát cá nhân. Quyền riêng tư và xử lý dữ liệu Google tuân
              thủ đầy đủ theo{' '}
              <Link href="/privacy" className={styles.inlineLink}>
                Chính sách bảo mật (/privacy)
              </Link>
              .
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>5. Liên hệ hỗ trợ (Contact)</h2>
            <p>
              Email hỗ trợ / Support email:{' '}
              <a href="mailto:lan.doanhuonglan@gmail.com" className={styles.inlineLink}>
                lan.doanhuonglan@gmail.com
              </a>
            </p>
          </section>
        </article>
      </main>

      <footer className={styles.publicFooter}>
        <div className={styles.publicFooterInner}>
          <span>© {new Date().getFullYear()} SPeanut</span>
          <div style={{ display: 'flex', gap: 16 }}>
            <Link href="/" className={styles.inlineLink}>
              Trang chủ
            </Link>
            <Link href="/privacy" className={styles.inlineLink}>
              Chính sách bảo mật
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
