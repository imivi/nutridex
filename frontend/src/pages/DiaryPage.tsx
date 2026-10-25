import { useState, useRef, useEffect } from 'react'
import { Link } from 'wouter'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { parseNaturalFoodText } from '../parser'
import { setFuzzyFoodCatalog, getFuzzyFoodSuggestions } from '../fuzzy'
import { useAuth } from '../store/authStore'
import type { DayLogResponse, SyncPayload, Food } from '../types'
import styles from './DiaryPage.module.css'

function getTodayString(): string {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function shiftDateString(dateStr: string, daysDelta: number): string {
  // Parse YYYY-MM-DD components directly to avoid time-zone offsets
  const [year, month, day] = dateStr.split('-').map(Number)
  const d = new Date(year, month - 1, day)
  d.setDate(d.getDate() + daysDelta)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const dt = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${dt}`
}

export function DiaryPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [selectedDay, setSelectedDay] = useState(getTodayString)
  const [textInput, setTextInput] = useState('')
  const [isSyncing, setIsSyncing] = useState(false)

  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Fetch foods catalog to initialize client-side fuzzy matcher
  const { data: foodsCatalog } = useQuery<Food[]>({
    queryKey: ['foods'],
    queryFn: async () => {
      const res = await api.get<Food[]>('/foods')
      return res.data
    },
    enabled: !!user,
  })

  useEffect(() => {
    if (foodsCatalog && foodsCatalog.length > 0) {
      setFuzzyFoodCatalog(foodsCatalog)
    }
  }, [foodsCatalog])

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

  const handlePrevDay = () => {
    setSelectedDay((prev) => shiftDateString(prev, -1))
  }

  const handleNextDay = () => {
    setSelectedDay((prev) => shiftDateString(prev, 1))
  }

  // Handle accepting a fuzzy suggestion in the UI
  const handleAcceptSuggestion = (oldRawWord: string, replacementFoodName: string) => {
    const regex = new RegExp(`\\b${oldRawWord}\\b`, 'i')
    const updatedText = textInput.replace(regex, replacementFoodName)
    setTextInput(updatedText)
    setIsSyncing(true)

    const parsedItems = parseNaturalFoodText(updatedText)
    syncMutation.mutate({
      day: selectedDay,
      raw_text: updatedText,
      items: parsedItems,
    })
  }

  if (!user) {
    return (
      <div className={styles.authNotice}>
        <h2>Sign in required</h2>
        <p>Please log in to track your food diary and view nutrient breakdowns.</p>
        <Link href="/login" className={styles.primaryLink}>
          Go to Sign In
        </Link>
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
    <div className={styles.pageContainer}>
      {/* Date Picker Header with Prev/Next Controls */}
      <div className={styles.topBar}>
        <div className={styles.daySelector}>
          <button
            type="button"
            className={styles.dayNavBtn}
            onClick={handlePrevDay}
            aria-label="Previous day"
            title="Previous day"
          >
            <svg
              className={styles.navIcon}
              viewBox="0 0 20 20"
              fill="currentColor"
              width="18"
              height="18"
            >
              <path
                fillRule="evenodd"
                d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </button>

          <label htmlFor="day">Day:</label>
          <input
            id="day"
            type="date"
            className={styles.dateInput}
            value={selectedDay}
            onChange={(e) => setSelectedDay(e.target.value)}
          />

          <button
            type="button"
            className={styles.dayNavBtn}
            onClick={handleNextDay}
            aria-label="Next day"
            title="Next day"
          >
            <svg
              className={styles.navIcon}
              viewBox="0 0 20 20"
              fill="currentColor"
              width="18"
              height="18"
            >
              <path
                fillRule="evenodd"
                d="M7.293 14.707a1 1 0 010-1.414L10.586 10 7.293 6.707a1 1 0 011.414-1.414l4 4a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0z"
                clipRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* 1. Daily Summary (Total Calories & Macros) ABOVE Textarea */}
      <section className={styles.summaryCard}>
        <div className={styles.summaryHeader}>
          <h2 className={styles.cardTitle}>Daily Summary</h2>
          <span className={styles.cardSubtitle}>Total calories & macronutrients</span>
        </div>

        <div className={styles.macroSummary}>
          <div className={`${styles.macroBox} ${styles.macroHighlight}`}>
            <div className={styles.macroLabel}>Total Calories</div>
            <div className={styles.macroVal}>
              {totalNutrients.calories.toFixed(1)} <span className={styles.unit}>kcal</span>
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
      </section>

      {/* 2. Textarea with Explanation in Placeholder */}
      <section className={styles.card}>
        <div className={styles.diaryHeader}>
          <h2 className={styles.cardTitle}>Food Diary</h2>
          <div className={styles.syncIndicator}>
            {isSyncing ? (
              <>
                <span className={styles.syncPulse} />
                <span>Saving & matching foods...</span>
              </>
            ) : (
              <span>✓ All changes saved</span>
            )}
          </div>
        </div>

        <textarea
          className={styles.textarea}
          value={textInput}
          onChange={handleTextChange}
          placeholder="Type what you ate with weights (e.g. 100g potatoes, 130 grams of pasta, chocolate 12g). Saves automatically after 1s."
          disabled={isLoadingDay}
        />
      </section>

      {/* 3. Nutrient Breakdown Table BELOW Textarea */}
      <section className={styles.card}>
        <div className={styles.tableHeaderArea}>
          <h3 className={styles.cardTitle}>Item Breakdown</h3>
          <span className={styles.cardSubtitle}>Detailed nutrients per logged item</span>
        </div>

        {!dayData?.items || dayData.items.length === 0 ? (
          <p className={styles.emptyState}>No items parsed for this day yet.</p>
        ) : (
          <div className={styles.tableWrapper}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Food Description</th>
                  <th>Amount</th>
                  <th>Calories</th>
                  <th>Carbs</th>
                  <th>Protein</th>
                  <th>Fats</th>
                  <th>Fiber</th>
                </tr>
              </thead>
              <tbody>
                {dayData.items.map((item, index) => {
                  const suggestions =
                    !item.food_id && item.description
                      ? getFuzzyFoodSuggestions(item.description, 2)
                      : []

                  return (
                    <tr key={item.id ?? index}>
                      <td className={styles.foodName}>
                        {item.description || 'Unknown item'}
                        {!item.food_id && (
                          <div className={styles.unmatchedBox}>
                            <span className={styles.unmatchedTag}>unmatched</span>
                            {suggestions.length > 0 && (
                              <div className={styles.suggestionRow}>
                                <span>Did you mean:</span>
                                {suggestions.map((s) => (
                                  <button
                                    key={s.id}
                                    type="button"
                                    className={styles.suggestionPill}
                                    onClick={() =>
                                      handleAcceptSuggestion(
                                        item.description || '',
                                        s.description
                                      )
                                    }
                                  >
                                    {s.description}
                                  </button>
                                ))}
                              </div>
                            )}
                          </div>
                        )}
                      </td>
                      <td>{item.grams}g</td>
                      <td className={styles.calorieCell}>
                        {item.nutrients ? `${item.nutrients.calories} kcal` : '-'}
                      </td>
                      <td>{item.nutrients ? `${item.nutrients.carbs}g` : '-'}</td>
                      <td>{item.nutrients ? `${item.nutrients.protein}g` : '-'}</td>
                      <td>{item.nutrients ? `${item.nutrients.fats}g` : '-'}</td>
                      <td>{item.nutrients ? `${item.nutrients.fiber}g` : '-'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
