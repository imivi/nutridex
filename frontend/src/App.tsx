import { useState, useRef } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api, setCredentials, clearCredentials } from './api'
import { parseNaturalFoodText } from './parser'
import type { DayLogResponse, User, SyncPayload } from './types'
import styles from './App.module.css'

function getTodayString(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function App() {
  const queryClient = useQueryClient()
  const [user, setUser] = useState<User | null>(null)
  const [isRegisterMode, setIsRegisterMode] = useState(false)
  const [authUsername, setAuthUsername] = useState('admin')
  const [authPassword, setAuthPassword] = useState('password123')
  const [authError, setAuthError] = useState<string | null>(null)

  const [selectedDay, setSelectedDay] = useState(getTodayString)
  const [textInput, setTextInput] = useState('')
  const [isSyncing, setIsSyncing] = useState(false)

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Query to verify and fetch logged in user
  const { refetch: checkAuth, isFetching: isCheckingAuth } = useQuery({
    queryKey: ['currentUser'],
    queryFn: async () => {
      const res = await api.get<User>('/users/me')
      return res.data
    },
    enabled: false,
    retry: false,
  })

  // Fetch day's log
  const { data: dayData, isLoading: isLoadingDay } = useQuery({
    queryKey: ['dayLog', selectedDay, user?.id],
    queryFn: async () => {
      const res = await api.get<DayLogResponse>(`/logs/${selectedDay}`)
      return res.data
    },
    enabled: !!user,
  })

  // Synchronize textarea state when day or remote day data changes
  const [lastDayKey, setLastDayKey] = useState<string>('')
  const currentDayKey = `${selectedDay}:${user?.id}`
  if (dayData && lastDayKey !== currentDayKey) {
    setLastDayKey(currentDayKey)
    setTextInput(dayData.raw_text || '')
  }

  // Mutation to sync logged foods with server
  const syncMutation = useMutation({
    mutationFn: async (payload: SyncPayload) => {
      const res = await api.put<DayLogResponse>('/logs/sync', payload)
      return res.data
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['dayLog', selectedDay, user?.id], data)
      setIsSyncing(false)
    },
    onError: (err) => {
      console.error('Failed to sync logs:', err)
      setIsSyncing(false)
    },
  })

  // Handle natural language input with 1-second debounce
  const handleTextChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const newText = e.target.value
    setTextInput(newText)

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current)
    }

    setIsSyncing(true)

    debounceTimerRef.current = setTimeout(() => {
      const parsedItems = parseNaturalFoodText(newText)
      syncMutation.mutate({
        day: selectedDay,
        raw_text: newText,
        items: parsedItems,
      })
    }, 1000)
  }

  // Handle Authentication (Login / Register)
  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setAuthError(null)

    try {
      if (isRegisterMode) {
        await api.post('/users', {
          username: authUsername,
          password: authPassword,
        })
      }

      setCredentials(authUsername, authPassword)
      const res = await checkAuth()
      if (res.data) {
        setUser(res.data)
      } else {
        throw new Error('Invalid credentials')
      }
    } catch (err: any) {
      setAuthError(
        err.response?.data?.detail || err.message || 'Authentication failed'
      )
      clearCredentials()
    }
  }

  const handleLogout = () => {
    clearCredentials()
    setUser(null)
    setTextInput('')
    queryClient.clear()
  }

  // Not logged in view
  if (!user) {
    return (
      <div className={styles.authContainer}>
        <h2 className={styles.authTitle}>Nutridex</h2>
        <p className={styles.authSubtitle}>
          {isRegisterMode ? 'Create a new account' : 'Sign in to log your nutrition'}
        </p>

        {authError && <div className={styles.errorMessage}>{authError}</div>}

        <form onSubmit={handleAuthSubmit} className={styles.authForm}>
          <div className={styles.formGroup}>
            <label htmlFor="username">Username</label>
            <input
              id="username"
              type="text"
              className={styles.inputField}
              value={authUsername}
              onChange={(e) => setAuthUsername(e.target.value)}
              required
            />
          </div>

          <div className={styles.formGroup}>
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              className={styles.inputField}
              value={authPassword}
              onChange={(e) => setAuthPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className={styles.primaryBtn}
            disabled={isCheckingAuth}
          >
            {isCheckingAuth
              ? 'Checking...'
              : isRegisterMode
              ? 'Register'
              : 'Log In'}
          </button>
        </form>

        <button
          type="button"
          className={styles.authToggle}
          onClick={() => {
            setIsRegisterMode(!isRegisterMode)
            setAuthError(null)
          }}
        >
          {isRegisterMode
            ? 'Already have an account? Sign in'
            : "Don't have an account? Register"}
        </button>
      </div>
    )
  }

  const totalNutrients = dayData?.total_nutrients || {
    calories: 0,
    carbs: 0,
    protein: 0,
    fats: 0,
    fiber: 0,
  }

  return (
    <div className={styles.container}>
      {/* Top Header */}
      <header className={styles.header}>
        <div className={styles.titleArea}>
          <h1>Nutridex</h1>
          <p>Natural language food diary & calorie tracker</p>
        </div>
        <div className={styles.userBar}>
          <span className={styles.badge}>👤 {user.username}</span>
          <button
            type="button"
            className={styles.logoutBtn}
            onClick={handleLogout}
          >
            Sign out
          </button>
        </div>
      </header>

      {/* Date Picker */}
      <div className={styles.daySelector}>
        <label htmlFor="day">Day:</label>
        <input
          id="day"
          type="date"
          className={styles.dateInput}
          value={selectedDay}
          onChange={(e) => setSelectedDay(e.target.value)}
        />
      </div>

      <div className={styles.mainGrid}>
        {/* Left Column: Natural Language Input */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Food Diary</h2>
          <p className={styles.cardHint}>
            Type what you ate with weights (e.g. <code>100g potatoes, 130 grams of pasta, chocolate 12g</code>). Saves automatically after 1s.
          </p>

          <textarea
            className={styles.textarea}
            value={textInput}
            onChange={handleTextChange}
            placeholder="e.g. 100g potatoes, 130 grams of pasta, chocolate 12g"
            disabled={isLoadingDay}
          />

          <div className={styles.syncIndicator}>
            {isSyncing ? (
              <>
                <span className={styles.syncPulse} />
                <span>Saving changes...</span>
              </>
            ) : (
              <span>✓ All changes saved</span>
            )}
          </div>
        </div>

        {/* Right Column: Calories & Nutrients Breakdown */}
        <div className={styles.card}>
          <h2 className={styles.cardTitle}>Daily Summary</h2>
          <p className={styles.cardHint}>Live calories & macronutrient totals</p>

          <div className={styles.macroSummary}>
            <div className={`${styles.macroBox} ${styles.macroHighlight}`}>
              <div className={styles.macroLabel}>Total Calories</div>
              <div className={styles.macroVal}>
                {totalNutrients.calories.toFixed(1)} kcal
              </div>
            </div>

            <div className={styles.macroBox}>
              <div className={styles.macroLabel}>Protein</div>
              <div className={styles.macroValSmall}>
                {totalNutrients.protein.toFixed(1)}g
              </div>
            </div>

            <div className={styles.macroBox}>
              <div className={styles.macroLabel}>Carbs</div>
              <div className={styles.macroValSmall}>
                {totalNutrients.carbs.toFixed(1)}g
              </div>
            </div>

            <div className={styles.macroBox}>
              <div className={styles.macroLabel}>Fats</div>
              <div className={styles.macroValSmall}>
                {totalNutrients.fats.toFixed(1)}g
              </div>
            </div>

            <div className={styles.macroBox}>
              <div className={styles.macroLabel}>Fiber</div>
              <div className={styles.macroValSmall}>
                {totalNutrients.fiber.toFixed(1)}g
              </div>
            </div>
          </div>

          <h3 className={styles.cardTitle} style={{ fontSize: '1rem', marginTop: '1rem' }}>
            Item Breakdown
          </h3>

          <div className={styles.itemsList}>
            {(!dayData?.items || dayData.items.length === 0) ? (
              <p className={styles.emptyState}>No items parsed for this day yet.</p>
            ) : (
              dayData.items.map((item, index) => (
                <div key={item.id ?? index} className={styles.itemRow}>
                  <div className={styles.itemDetails}>
                    <span className={styles.itemName}>
                      {item.description || 'Unknown item'}
                    </span>
                    <span className={styles.itemWeight}>
                      {item.grams}g
                      {!item.food_id && (
                        <span className={styles.unmatchedTag}> (unmatched food)</span>
                      )}
                    </span>
                  </div>
                  <div className={styles.itemMacros}>
                    {item.nutrients ? (
                      <>
                        <div className={styles.itemCalories}>
                          {item.nutrients.calories} kcal
                        </div>
                        <div className={styles.itemSubNutrients}>
                          P: {item.nutrients.protein}g | C: {item.nutrients.carbs}g | F: {item.nutrients.fats}g
                        </div>
                      </>
                    ) : (
                      <span className={styles.unmatchedTag}>No macro data</span>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

export default App