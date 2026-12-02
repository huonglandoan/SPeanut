import type { Metadata } from 'next';
import Link from 'next/link';
import PublicHeader from '../components/public/PublicHeader';
import styles from '../styles/PublicPages.module.css';

export const metadata: Metadata = {
  title: 'Chính sách bảo mật (Privacy Policy) | SPeanut',
  description:
    'Chính sách bảo mật của SPeanut — ứng dụng quản lý lương gia sư, lịch dạy học và đồng bộ sự kiện lên Google Calendar.',
  alternates: {
    canonical: 'https://s-peanut.vercel.app/privacy',
  },
  openGraph: {
    title: 'Privacy Policy | SPeanut',
    description:
      'SPeanut only requests minimal Google Calendar events access to create and update your teaching sessions.',
    url: 'https://s-peanut.vercel.app/privacy',
  },
};

export default function PrivacyPolicyPage() {
  return (
    <div className={styles.pageShell}>
      <PublicHeader activePath="/privacy" />

      <main className={styles.mainContainer}>
        <article className={styles.legalCard}>
          <div>
            <span className={styles.badge}>Tiếng Việt &amp; English · Official Policy</span>
            <h1 className={styles.legalTitle} style={{ marginTop: 12 }}>
              Chính Sách Bảo Mật / Privacy Policy — SPeanut
            </h1>
            <p className={styles.legalMeta}>
              Cập nhật lần cuối / Last updated: 2026-12-03 · Tên miền chính thức: https://s-peanut.vercel.app
            </p>
          </div>

          <section className={styles.legalSection}>
            <h2>1. Giới thiệu ứng dụng (About SPeanut)</h2>
            <p>
              <strong>Tiếng Việt:</strong> SPeanut là ứng dụng web hỗ trợ gia sư và trợ giảng quản lý lớp
              học, theo dõi lịch dạy hàng tuần, tự động tính thù lao/lương theo từng giai đoạn thay đổi và
              tùy chọn đồng bộ lịch buổi dạy lên Google Calendar cá nhân của người dùng.
            </p>
            <p>
              <strong>English:</strong> SPeanut is a web application for tutors and teaching assistants to
              manage classes, track recurring teaching schedules, automatically calculate monthly payroll,
              and optionally sync teaching session events to their personal Google Calendar.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>2. Dữ liệu Google chúng tôi truy cập &amp; phạm vi quyền (Google Data &amp; OAuth Scopes)</h2>
            <p>
              <strong>Tiếng Việt:</strong> Khi bạn đăng nhập bằng Google và sử dụng tính năng đồng bộ lịch,
              SPeanut chỉ yêu cầu thông tin nhận diện cơ bản (<span className={styles.codePill}>email</span>,{' '}
              <span className={styles.codePill}>profile</span>) và quyền Google Calendar tối thiểu{' '}
              <span className={styles.codePill}>https://www.googleapis.com/auth/calendar.events</span>{' '}
              (chỉ thao tác tạo/cập nhật/xóa sự kiện buổi dạy do chính SPeanut tạo).
            </p>
            <ul>
              <li>
                <strong>Chỉ tạo &amp; cập nhật sự kiện buổi dạy:</strong> Ứng dụng dùng quyền{' '}
                <span className={styles.codePill}>calendar.events</span> để thêm hoặc cập nhật lại các sự
                kiện mang thẻ <code>[SPeanut]</code> cho tháng bạn chủ động bấm &ldquo;Đồng bộ Google&rdquo;.
              </li>
              <li>
                <strong>Không đọc lịch sử sự kiện cá nhân khác:</strong> SPeanut không thu thập, không lưu
                trữ nội dung lịch cá nhân ngoài các buổi dạy của bạn và không yêu cầu toàn quyền{' '}
                <span className={styles.codePill}>calendar</span>.
              </li>
            </ul>
            <p>
              <strong>English:</strong> When signing in with Google and using Calendar Sync, SPeanut only
              requests basic identity scopes (<span className={styles.codePill}>email</span>,{' '}
              <span className={styles.codePill}>profile</span>) and the minimal Google Calendar scope{' '}
              <span className={styles.codePill}>https://www.googleapis.com/auth/calendar.events</span>.
              This permission is used exclusively when you trigger &ldquo;Sync Google&rdquo; to create,
              update, or replace your <code>[SPeanut]</code> teaching session events.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>3. Cam kết không chia sẻ dữ liệu (Data Storage &amp; Zero Third-Party Sharing)</h2>
            <p>
              <strong>Tiếng Việt:</strong> SPeanut chỉ lưu dữ liệu lớp học, lịch dạy và bảng lương bạn tự
              nhập để phục vụ chính tài khoản của bạn. Chúng tôi <strong>không bán, không cho thuê, không
              chia sẻ dữ liệu cá nhân hay dữ liệu Google Calendar</strong> cho bất kỳ bên thứ ba nào, và
              không sử dụng dữ liệu Google cho quảng cáo hoặc huấn luyện mô hình AI bên ngoài.
            </p>
            <p>
              <strong>English:</strong> SPeanut only stores the class schedules, overrides, and payroll
              entries you enter to operate your account. We <strong>do not store your private Google
              Calendar history on external servers, do not sell, and do not share any personal or Google
              user data with third parties</strong>. SPeanut&apos;s use of information received from Google
              APIs adheres to the Google API Services User Data Policy, including the Limited Use
              requirements.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>4. Quyền kiểm soát &amp; thu hồi truy cập (Your Control &amp; Data Deletion)</h2>
            <p>
              <strong>Tiếng Việt:</strong> Bạn có thể thu hồi quyền truy cập Google Calendar của SPeanut bất
              cứ lúc nào tại trang Bảo mật Tài khoản Google (Google Account Permissions), hoặc liên hệ với
              chúng tôi qua email bên dưới để yêu cầu xóa toàn bộ dữ liệu tài khoản.
            </p>
            <p>
              <strong>English:</strong> You may revoke SPeanut&apos;s Google access at any time from your
              Google Account Third-Party Access settings, or contact us via email below to request complete
              deletion of your account data.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>5. Thông tin liên hệ (Contact Information)</h2>
            <p>
              Mọi thắc mắc về Chính sách bảo mật hoặc yêu cầu xóa dữ liệu, vui lòng liên hệ quản trị viên
              SPeanut / For privacy inquiries or data deletion requests, please contact:
            </p>
            <p>
              <strong>Email:</strong>{' '}
              <a href="mailto:lanhuong04011643@gmail.com" className={styles.inlineLink}>
                lanhuong04011643@gmail.com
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
            <Link href="/terms" className={styles.inlineLink}>
              Điều khoản dịch vụ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
