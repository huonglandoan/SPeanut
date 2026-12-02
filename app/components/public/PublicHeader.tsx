import Image from 'next/image';
import Link from 'next/link';
import styles from '../../styles/PublicPages.module.css';

interface PublicHeaderProps {
  activePath?: '/' | '/privacy' | '/terms';
}

export default function PublicHeader({ activePath = '/' }: PublicHeaderProps) {
  return (
    <header className={styles.topBar}>
      <div className={styles.topBarInner}>
        <Link href="/" className={styles.brandLink}>
          <Image
            src="/peanut.png"
            alt="SPeanut"
            width={28}
            height={28}
            style={{ objectFit: 'contain' }}
          />
          <span>SPeanut</span>
        </Link>

        <nav className={styles.navLinks} aria-label="Public navigation">
          <Link
            href="/privacy"
            className={`${styles.navLink} ${activePath === '/privacy' ? styles.navLinkActive : ''}`}
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className={`${styles.navLink} ${activePath === '/terms' ? styles.navLinkActive : ''}`}
          >
            Terms
          </Link>
          <Link href="/login" className={styles.navCta}>
            Đăng nhập
          </Link>
        </nav>
      </div>
    </header>
  );
}
