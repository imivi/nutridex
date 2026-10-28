import { useState, useEffect } from 'react'
import { Link, useLocation } from 'wouter'
import { useQueryClient } from '@tanstack/react-query'
import { useAuth } from '../store/authStore'
import styles from './Navbar.module.css'

export function Navbar() {
  const [location] = useLocation()
  const { user, logout } = useAuth()
  const queryClient = useQueryClient()
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  // Automatically close mobile menu on route change or auth change
  useEffect(() => {
    setIsMobileMenuOpen(false)
  }, [location, user])

  const handleLogout = async () => {
    setIsMobileMenuOpen(false)
    await logout()
    queryClient.clear()
  }

  const navItems = [
    { href: '/', label: 'Diary' },
    { href: '/stats', label: 'Statistics' },
    { href: '/foods', label: 'Foods' },
    { href: '/weight', label: 'Weight' },
    { href: '/settings', label: 'Settings' },
  ]

  return (
    <header className={styles.header}>
      <div className={styles.navBarTop}>
        <div className={styles.titleArea}>
          <Link
            href="/"
            className={styles.brandLink}
            onClick={() => setIsMobileMenuOpen(false)}
          >
            <img src="/clover.svg" alt="Nutridex" className={styles.brandLogo} />
            <h1 className={styles.brandTitle}>
              Nutri<span className={styles.brandAccent}>dex</span>
            </h1>
          </Link>

          {/* Desktop Navigation Links (only when logged in) */}
          {user && (
            <nav className={styles.desktopNavLinks}>
              {navItems.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`${styles.navLink} ${
                    location === item.href ? styles.navLinkActive : ''
                  }`}
                >
                  {item.label}
                </Link>
              ))}
            </nav>
          )}
        </div>

        {/* User bar (Sign in when logged out, User + Sign out when logged in) */}
        {user ? (
          <>
            <div className={styles.desktopUserBar}>
              <span className={styles.badge}>👤 {user.username}</span>
              <button
                type="button"
                className={styles.logoutBtn}
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>

            {/* Mobile Hamburger Menu Toggle Button */}
            <button
              type="button"
              className={styles.mobileMenuBtn}
              onClick={() => setIsMobileMenuOpen((prev) => !prev)}
              aria-label={isMobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMobileMenuOpen}
            >
              {isMobileMenuOpen ? (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              ) : (
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <line x1="4" y1="6" x2="20" y2="6" />
                  <line x1="4" y1="12" x2="20" y2="12" />
                  <line x1="4" y1="18" x2="20" y2="18" />
                </svg>
              )}
            </button>
          </>
        ) : (
          <div className={styles.loggedOutBar}>
            <Link href="/login" className={styles.loginBtn}>
              Sign in
            </Link>
          </div>
        )}
      </div>

      {/* Mobile Collapsible Navigation Menu (only when logged in) */}
      {user && (
        <div
          className={`${styles.mobileMenu} ${
            isMobileMenuOpen ? styles.mobileMenuOpen : ''
          }`}
        >
          <nav className={styles.mobileNavLinks}>
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`${styles.mobileNavLink} ${
                  location === item.href ? styles.mobileNavLinkActive : ''
                }`}
                onClick={() => setIsMobileMenuOpen(false)}
              >
                {item.label}
              </Link>
            ))}
          </nav>

          <div className={styles.mobileUserBar}>
            <div className={styles.mobileUserRow}>
              <span className={styles.badge}>👤 {user.username}</span>
              <button
                type="button"
                className={styles.logoutBtn}
                onClick={handleLogout}
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      )}
    </header>
  )
}
