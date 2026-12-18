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
              Cập nhật lần cuối / Last updated: 2026-12-18 · Tên miền chính thức: https://s-peanut.vercel.app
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
            <h2>2. Dữ liệu Google truy cập &amp; mục đích sử dụng (Google Data &amp; OAuth Scopes)</h2>
            <p>
              <strong>Tiếng Việt:</strong> Khi đăng nhập bằng Google và dùng tính năng đồng bộ lịch, SPeanut
              chỉ xin quyền tối thiểu cần thiết để vận hành đúng chức năng người dùng kích hoạt:
            </p>
            <ul>
              <li>
                <span className={styles.codePill}>openid</span>,{' '}
                <span className={styles.codePill}>.../auth/userinfo.email</span>,{' '}
                <span className={styles.codePill}>.../auth/userinfo.profile</span>: Dùng để xác thực tài
                khoản, hiển thị tên và ảnh đại diện hồ sơ gia sư/trợ giảng của bạn trong SPeanut.
              </li>
              <li>
                <span className={styles.codePill}>https://www.googleapis.com/auth/calendar.events</span>: Chỉ
                kích hoạt khi bạn chủ động bấm &ldquo;Đồng bộ Google&rdquo;, dùng để tạo, cập nhật hoặc xóa
                các sự kiện buổi dạy mang thẻ <code>[SPeanut]</code> trong Google Calendar chính của bạn.
                SPeanut không đọc, không thu thập hay chỉnh sửa các sự kiện cá nhân khác không do SPeanut tạo.
              </li>
            </ul>
            <p>
              <strong>English:</strong> SPeanut adheres to the principle of least privilege. Basic identity
              scopes (<code>email</code>, <code>profile</code>) authenticate your account and populate your
              profile. The <span className={styles.codePill}>.../auth/calendar.events</span> scope is requested
              only when you click &ldquo;Sync Google&rdquo; to create, update, or remove <code>[SPeanut]</code>{' '}
              teaching session events on your primary Google Calendar without accessing unrelated personal events.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>3. Hạ tầng, Bên thứ ba &amp; Limited Use (Infrastructure, Third-Party Sharing &amp; AI/ML)</h2>
            <p>
              <strong>Tiếng Việt:</strong> SPeanut vận hành trên hạ tầng đám mây gồm <strong>Vercel</strong>{' '}
              (lưu trữ giao diện &amp; định tuyến máy chủ) và <strong>Supabase</strong> (xác thực đăng nhập
              và lưu trữ dữ liệu lớp học, lịch dạy, bảng lương do chính bạn nhập). Dữ liệu Google Calendar chỉ
              được trao đổi trực tiếp giữa trình duyệt của bạn và Google Calendar APIs,{' '}
              <strong>không gửi sang Supabase, không bán, không chia sẻ cho đối tác quảng cáo, môi giới dữ
              liệu hay bất kỳ bên thứ ba nào khác</strong>.
            </p>
            <p>
              <strong>English:</strong> SPeanut uses <strong>Vercel</strong> for web hosting and{' '}
              <strong>Supabase</strong> exclusively for user authentication and storing user-entered class
              schedules and payroll records. Google Calendar event data flows directly between your browser and
              Google Calendar APIs and is <strong>never transferred to, stored on, or shared with Supabase, data
              brokers, advertising networks, or third-party AI services</strong>. Optional AI chat assistance
              only processes text you manually submit and never receives raw, aggregated, anonymized, or derived
              Google user or Google Calendar data.
            </p>
            <p>
              <strong>Google API Services User Data Policy (Limited Use):</strong> SPeanut&apos;s use and
              transfer to any other app of information received from Google APIs strictly adheres to the{' '}
              <a
                href="https://developers.google.com/terms/api-services-user-data-policy"
                target="_blank"
                rel="noopener noreferrer"
                className={styles.inlineLink}
              >
                Google API Services User Data Policy
              </a>
              , including the Limited Use requirements. No raw, aggregated, anonymized, or derived Google user
              data is used for targeted advertising, market research, creditworthiness, or developing, improving,
              or training generalized AI/ML models.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>4. Biện pháp bảo vệ dữ liệu (Data Protection &amp; Security Safeguards)</h2>
            <ul>
              <li>
                <strong>Mã hóa khi truyền tải (Encryption in Transit):</strong> Toàn bộ kết nối giữa thiết bị
                người dùng, máy chủ Vercel, Supabase và Google APIs đều được bảo vệ bằng giao thức HTTPS/TLS.
              </li>
              <li>
                <strong>Mã hóa lưu trữ &amp; phân quyền (Encryption at Rest &amp; Access Controls):</strong> Dữ
                liệu tài khoản và lớp học trong cơ sở dữ liệu Supabase được mã hóa khi lưu trữ và cô lập chặt
                chẽ theo từng tài khoản bằng cơ chế PostgreSQL Row-Level Security (RLS) cùng xác thực phiên
                phía máy chủ.
              </li>
              <li>
                <strong>Token ngắn hạn phía trình duyệt (Ephemeral OAuth Tokens):</strong> Token truy cập
                Google Calendar chỉ giữ tạm trong <code>sessionStorage</code> suốt phiên làm việc hiện tại,
                không lưu vào cơ sở dữ liệu và bị xóa ngay khi bạn đăng xuất.
              </li>
            </ul>
            <p>
              <strong>English Summary:</strong> All traffic is encrypted in transit via HTTPS/TLS. Stored
              account records in Supabase are encrypted at rest and protected by per-user PostgreSQL Row-Level
              Security (RLS) and authenticated server-side access controls. Google Calendar OAuth access tokens
              are ephemeral, kept only in browser <code>sessionStorage</code>, never persisted in our database,
              and cleared immediately upon sign-out.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>5. Thời hạn lưu trữ, Thu hồi quyền &amp; Xóa dữ liệu (Retention &amp; Deletion)</h2>
            <ul>
              <li>
                <strong>Token &amp; dữ liệu Google Calendar:</strong> Token truy cập Google Calendar tự hết hạn
                sau ~1 giờ hoặc bị xóa ngay khi bạn đăng xuất / đóng phiên trình duyệt. SPeanut không lưu giữ
                lịch sử Google Calendar cá nhân của bạn trên máy chủ.
              </li>
              <li>
                <strong>Dữ liệu tài khoản &amp; lớp học:</strong> Chỉ lưu trữ trong thời gian tài khoản còn
                hoạt động. Bạn có thể thu hồi quyền truy cập Google của SPeanut bất cứ lúc nào tại{' '}
                <a
                  href="https://myaccount.google.com/permissions"
                  target="_blank"
                  rel="noopener noreferrer"
                  className={styles.inlineLink}
                >
                  Google Account Third-Party Access
                </a>{' '}
                hoặc gửi email yêu cầu xóa toàn bộ dữ liệu — chúng tôi sẽ xóa vĩnh viễn toàn bộ hồ sơ và dữ
                liệu liên quan trong vòng tối đa <strong>7 ngày làm việc</strong>.
              </li>
            </ul>
            <p>
              <strong>English Summary:</strong> Ephemeral Google Calendar tokens expire automatically (~1 hour)
              or are wiped upon sign-out; no external Google Calendar history is retained on SPeanut servers.
              Account profile and teaching schedule records are retained only while your account is active. You
              may revoke SPeanut&apos;s Google access anytime via Google Account Permissions or request full
              account deletion via email below; verified deletion requests are completed permanently within{' '}
              <strong>7 business days</strong>.
            </p>
          </section>

          <section className={styles.legalSection}>
            <h2>6. Thông tin liên hệ (Contact Information)</h2>
            <p>
              Mọi thắc mắc về Chính sách bảo mật, quyền riêng tư hoặc yêu cầu xóa dữ liệu, vui lòng liên hệ /
              For privacy inquiries or data deletion requests, please contact:
            </p>
            <p>
              <strong>Email:</strong>{' '}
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
            <Link href="/terms" className={styles.inlineLink}>
              Điều khoản dịch vụ
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
