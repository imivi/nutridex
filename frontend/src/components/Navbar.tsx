import { Link, useLocation } from 'wouter'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../store/authStore'
import styles from './Navbar.module.css'

export function Navbar() {
  const [location] = useLocation()
  const { user, logout } = useAuth()
  const queryClient = useQueryClient()

  const handleLogout = async () => {
    await logout()
    queryClient.clear()
  }

  return (
    <header className={styles.header}>
      <div className={styles.titleArea}>
        <Link href="/" className={styles.brandLink}>
          <img src="/clover.svg" alt="Nutridex" className={styles.brandLogo} />
          <h1 className={styles.brandTitle}>
            Nutri<span className={styles.brandAccent}>dex</span>
          </h1>
        </Link>
        <nav className={styles.navLinks}>
          <Link
            href="/"
            className={`${styles.navLink} ${location === '/' ? styles.navLinkActive : ''}`}
          >
            Diary
          </Link>
          <Link
            href="/stats"
            className={`${styles.navLink} ${location === '/stats' ? styles.navLinkActive : ''}`}
          >
            Statistics
          </Link>
          <Link
            href="/foods"
            className={`${styles.navLink} ${location === '/foods' ? styles.navLinkActive : ''}`}
          >
            Foods
          </Link>
          <Link
            href="/weights"
            className={`${styles.navLink} ${location === '/weights' ? styles.navLinkActive : ''}`}
          >
            Weights
          </Link>
          <Link
            href="/settings"
            className={`${styles.navLink} ${location === '/settings' ? styles.navLinkActive : ''}`}
          >
            Settings
          </Link>
        </nav>
      </div>

      <div className={styles.userBar}>
        {user ? (
          <>
            <span className={styles.badge}>👤 {user.username}</span>
            <button
              type="button"
              className={styles.logoutBtn}
              onClick={handleLogout}
            >
              Sign out
            </button>
          </>
        ) : (
          <Link href="/login" className={styles.loginBtn}>
            Sign in
          </Link>
        )}
      </div>
    </header>
  )
}
