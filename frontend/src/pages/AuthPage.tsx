import { useState } from 'react'
import { useLocation } from 'wouter'
import { api } from '../api'
import { useAuth } from '../store/authStore'
import type { User } from '../types'
import styles from './AuthPage.module.css'

export function AuthPage() {
  const [, setLocation] = useLocation()
  const { login } = useAuth()
  const [isRegisterMode, setIsRegisterMode] = useState(false)
  const [username, setUsername] = useState('admin')
  const [password, setPassword] = useState('password123')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)
    setLoading(true)

    try {
      if (isRegisterMode) {
        await api.post('/users', { username, password })
      }

      // Check credentials by calling /users/me with Basic auth token
      const token = btoa(`${username}:${password}`)
      const res = await api.get<User>('/users/me', {
        headers: { Authorization: `Basic ${token}` },
      })

      login(username, password, res.data)
      setLocation('/')
    } catch (err: any) {
      setError(
        err.response?.data?.detail || err.message || 'Authentication failed'
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className={styles.authContainer}>
      <h2 className={styles.authTitle}>Nutridex</h2>
      <p className={styles.authSubtitle}>
        {isRegisterMode ? 'Create a new account' : 'Sign in to log your nutrition'}
      </p>

      {error && <div className={styles.errorMessage}>{error}</div>}

      <form onSubmit={handleSubmit} className={styles.authForm}>
        <div className={styles.formGroup}>
          <label htmlFor="username">Username</label>
          <input
            id="username"
            type="text"
            className={styles.inputField}
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            required
          />
        </div>

        <div className={styles.formGroup}>
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            className={styles.inputField}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />
        </div>

        <button type="submit" className={styles.primaryBtn} disabled={loading}>
          {loading ? 'Please wait...' : isRegisterMode ? 'Register' : 'Log In'}
        </button>
      </form>

      <button
        type="button"
        className={styles.authToggle}
        onClick={() => {
          setIsRegisterMode(!isRegisterMode)
          setError(null)
        }}
      >
        {isRegisterMode
          ? 'Already have an account? Sign in'
          : "Don't have an account? Register"}
      </button>
    </div>
  )
}
