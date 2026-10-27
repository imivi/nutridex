import { useState, useRef, useEffect } from 'react'
import { Link } from 'wouter'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { parseNaturalFoodText, replaceFoodDescriptionInText } from '../utils/parser'
import {
  getActiveFoodUnderCursor,
  getAllFoodSegments,
  type ActiveWordSegment,
} from '../cursorFood'
import { useAuth } from '../store/authStore'
import { getTodayString, shiftDateString, formatFriendlyDate } from '../utils/date'
import type { DayLogResponse, SyncPayload, Food, WeightRecord, TargetRecord } from '../types'
import styles from './DiaryPage.module.css'

function formatNutrientInt(val: number): number {
  if (val < 1) return 0
  return Math.round(val)
}

export function DiaryPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [selectedDay, setSelectedDay] = useState(getTodayString)
  const [textInput, setTextInput] = useState('')
  const [isSyncing, setIsSyncing] = useState(false)

  // Cursor-aware fuzzy suggestions state
  const [activeSegment, setActiveSegment] = useState<ActiveWordSegment | null>(null)
  const [isTextareaFocused, setIsTextareaFocused] = useState(false)
  const [debouncedCandidate, setDebouncedCandidate] = useState('')

  // Weight logging state
  const [newWeightInput, setNewWeightInput] = useState('')
  const [isWeightModalOpen, setIsWeightModalOpen] = useState(false)

  const backdropRef = useRef<HTMLDivElement | null>(null)
  const textareaRef = useRef<HTMLTextAreaElement | null>(null)
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Fetch day's log
  const { data: dayData, isLoading: isLoadingDay } = useQuery({
    queryKey: ['dayLog', selectedDay, user?.id],
    queryFn: async () => {
      const res = await api.get<DayLogResponse>(`/logs/${selectedDay}`)
      return res.data
    },
    enabled: !!user,
  })

  // Fetch weights for the current day (today)
  const currentDay = getTodayString()
  const { data: currentDayWeights = [] } = useQuery<WeightRecord[]>({
    queryKey: ['weights', currentDay, user?.id],
    queryFn: async () => {
      const res = await api.get<WeightRecord[]>(`/weights/${currentDay}`)
      return res.data
    },
    enabled: !!user,
  })

  // Add weight mutation for the current day
  const addWeightMutation = useMutation({
    mutationFn: async (weight_kg: number) => {
      const res = await api.post<WeightRecord>('/weights', {
        day: currentDay,
        weight_kg,
      })
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weights'] })
      setNewWeightInput('')
      setIsWeightModalOpen(false)
    },
  })

  const handleAddWeight = (e: React.FormEvent) => {
    e.preventDefault()
    const val = parseFloat(newWeightInput)
    if (!isNaN(val) && val > 0) {
      addWeightMutation.mutate(val)
    }
  }

  // Fetch daily targets for user
  const { data: target } = useQuery<TargetRecord>({
    queryKey: ['targets', user?.id],
    queryFn: async () => {
      const res = await api.get<TargetRecord>('/targets')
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
    setActiveSegment(null)
  }

  // Active query candidate under cursor
  const activeCandidate = activeSegment?.foodDescriptionCandidate?.trim() || ''

  // Debounce candidate text changes to prevent spamming queries during fast typing
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedCandidate(activeCandidate)
    }, activeCandidate ? 150 : 0)
    return () => clearTimeout(timer)
  }, [activeCandidate])

  const normalizedCandidate = activeCandidate ? debouncedCandidate.toLowerCase() : ''
  const isDebouncing = activeCandidate.toLowerCase() !== normalizedCandidate

  // Cached candidate text to maintain smooth text during slide-out transitions
  const [cachedCandidate, setCachedCandidate] = useState('')
  useEffect(() => {
    if (activeSegment?.foodDescriptionCandidate) {
      setCachedCandidate(activeSegment.foodDescriptionCandidate)
    }
  }, [activeSegment?.foodDescriptionCandidate])

  const displayCandidate = activeSegment?.foodDescriptionCandidate || cachedCandidate
  const isSuggestionsOpen = Boolean(isTextareaFocused && activeSegment)

  // Query and cache suggestions with React Query (cached per unique food query text)
  const {
    data: cursorMatches = [],
    isLoading: isSuggestionsLoading,
    isFetching: isSuggestionsFetching,
  } = useQuery<Food[]>({
    queryKey: ['foodSearch', normalizedCandidate],
    queryFn: async () => {
      if (!normalizedCandidate) return []
      const res = await api.get<Food[]>('/foods/search', {
        params: { q: normalizedCandidate, limit: 5 },
      })
      return res.data
    },
    enabled: isTextareaFocused && normalizedCandidate.length > 0,
    staleTime: 5 * 60 * 1000, // Keep fresh for 5 mins to avoid refetching identical queries
    gcTime: 15 * 60 * 1000, // Retain in memory cache for 15 mins
  })

  const isSearchingSuggestions =
    (isSuggestionsLoading || isSuggestionsFetching || isDebouncing) &&
    activeCandidate.length > 0

  // Detect food under cursor
  const updateCursorMatches = (text: string, pos: number) => {
    const segment = getActiveFoodUnderCursor(text, pos)
    setActiveSegment(segment)
  }

  const handleCursorActivity = () => {
    if (textareaRef.current) {
      const pos = textareaRef.current.selectionStart
      updateCursorMatches(textInput, pos)
    }
  }

  const handleScroll = () => {
    if (textareaRef.current && backdropRef.current) {
      backdropRef.current.scrollTop = textareaRef.current.scrollTop
      backdropRef.current.scrollLeft = textareaRef.current.scrollLeft
    }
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
    const pos = e.target.selectionStart
    setTextInput(newText)
    updateCursorMatches(newText, pos)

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

  // Replace the food token currently under cursor with chosen suggestion
  const handleSelectCursorMatch = (chosenFood: Food) => {
    if (!activeSegment) return

    const { startIndex, endIndex } = activeSegment
    const before = textInput.slice(0, startIndex)
    const after = textInput.slice(endIndex)
    const updatedText = `${before}${chosenFood.description}${after}`

    setTextInput(updatedText)
    setIsSyncing(true)

    // Pre-populate query cache for the chosen food name
    queryClient.setQueryData(
      ['foodSearch', chosenFood.description.trim().toLowerCase()],
      [chosenFood]
    )

    // Position cursor right after inserted food name
    const newCursorPos = startIndex + chosenFood.description.length
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus()
        textareaRef.current.setSelectionRange(newCursorPos, newCursorPos)
        updateCursorMatches(updatedText, newCursorPos)
      }
    }, 0)

    const parsedItems = parseNaturalFoodText(updatedText)
    syncMutation.mutate({
      day: selectedDay,
      raw_text: updatedText,
      items: parsedItems,
    })
  }

  // Handle accepting a fuzzy suggestion in the table for a specific item row
  const handleAcceptSuggestion = (
    itemIndex: number,
    oldRawWord: string,
    replacementFoodName: string
  ) => {
    const updatedText = replaceFoodDescriptionInText(
      textInput,
      itemIndex,
      replacementFoodName,
      oldRawWord
    )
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

  const currentDayAvgWeight =
    currentDayWeights.length > 0
      ? (
          currentDayWeights.reduce((sum, w) => sum + w.weight_kg, 0) /
          currentDayWeights.length
        ).toFixed(1)
      : null

  const todayStr = getTodayString()
  const yesterdayStr = shiftDateString(todayStr, -1)
  const tomorrowStr = shiftDateString(todayStr, 1)

  const isToday = selectedDay === todayStr
  const isYesterday = selectedDay === yesterdayStr
  const isTomorrow = selectedDay === tomorrowStr

  return (
    <div className={styles.pageContainer}>
      {/* Date Picker Header with Prev/Next Controls & Daily Weight Logging */}
      <div className={styles.topBar}>
        <div className={styles.daySelectorWrapper}>
          <div className={styles.dayPickerCard}>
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

            <div className={styles.dateDisplayWrapper}>
              <svg
                className={styles.calendarIcon}
                viewBox="0 0 20 20"
                fill="currentColor"
                width="16"
                height="16"
                aria-hidden="true"
              >
                <path
                  fillRule="evenodd"
                  d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z"
                  clipRule="evenodd"
                />
              </svg>

              <span className={styles.dateLabel}>{formatFriendlyDate(selectedDay)}</span>

              <div className={styles.badgeSlot}>
                {isToday && <span className={styles.todayBadge}>Today</span>}
                {isYesterday && <span className={styles.relBadge}>Yesterday</span>}
                {isTomorrow && <span className={styles.relBadge}>Tomorrow</span>}
              </div>

              {/* Native Date Input Overlay */}
              <input
                id="day"
                type="date"
                className={styles.dateInputOverlay}
                value={selectedDay}
                onChange={(e) => setSelectedDay(e.target.value)}
                aria-label="Select date"
                title="Click to choose a date"
              />
            </div>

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

          {!isToday && (
            <button
              type="button"
              className={styles.jumpTodayBtn}
              onClick={() => setSelectedDay(todayStr)}
              title="Jump to today"
            >
              Jump to Today
            </button>
          )}
        </div>

        {/* Daily Weight Section */}
        <div className={styles.weightSection}>
          {currentDayAvgWeight !== null && (
            <div className={styles.avgWeightDisplay}>
              <span className={styles.avgWeightLabel}>Current day average:</span>
              <span className={styles.avgWeightValue}>{currentDayAvgWeight} kg</span>
            </div>
          )}
          <button
            type="button"
            className={styles.logWeightBtn}
            onClick={() => setIsWeightModalOpen(true)}
          >
            Log weight
          </button>
        </div>
      </div>

      {/* 1. Daily Summary (Total Calories & Macros) with Targets */}
      <section className={styles.summaryCard}>

        <div className={styles.macroSummary}>
          <div className={`${styles.macroBox} ${styles.macroHighlight}`}>
            <span className={styles.macroLabel}>Total Calories</span>
            <span className={styles.macroVal}>
              {formatNutrientInt(totalNutrients.calories)}
              <span className={styles.unit}> kcal</span>
              {target?.calories ? (
                <span className={styles.targetSubtext}>
                  {' '}/ {formatNutrientInt(target.calories)}
                </span>
              ) : null}
            </span>
            {target?.calories ? (
              <div className={styles.macroProgressBarTrack}>
                <div
                  className={styles.macroProgressBarFill}
                  style={{
                    width: `${Math.min(
                      Math.round((totalNutrients.calories / target.calories) * 100),
                      100
                    )}%`,
                  }}
                />
              </div>
            ) : null}
          </div>

          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>Carbs</span>
            <span className={`${styles.macroValSmall} ${styles.carbsColor}`}>
              {formatNutrientInt(totalNutrients.carbs)}g
              {target?.carbs ? (
                <span className={styles.targetSubtext}>
                  {' '}/ {formatNutrientInt(target.carbs)}
                </span>
              ) : null}
            </span>
            {target?.carbs ? (
              <div className={styles.macroProgressBarTrack}>
                <div
                  className={`${styles.macroProgressBarFill} ${styles.carbsBarFill}`}
                  style={{
                    width: `${Math.min(
                      Math.round((totalNutrients.carbs / target.carbs) * 100),
                      100
                    )}%`,
                  }}
                />
              </div>
            ) : null}
          </div>

          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>Protein</span>
            <span className={`${styles.macroValSmall} ${styles.proteinColor}`}>
              {formatNutrientInt(totalNutrients.protein)}g
              {target?.protein ? (
                <span className={styles.targetSubtext}>
                  {' '}/ {formatNutrientInt(target.protein)}
                </span>
              ) : null}
            </span>
            {target?.protein ? (
              <div className={styles.macroProgressBarTrack}>
                <div
                  className={`${styles.macroProgressBarFill} ${styles.proteinBarFill}`}
                  style={{
                    width: `${Math.min(
                      Math.round((totalNutrients.protein / target.protein) * 100),
                      100
                    )}%`,
                  }}
                />
              </div>
            ) : null}
          </div>

          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>Fats</span>
            <span className={`${styles.macroValSmall} ${styles.fatsColor}`}>
              {formatNutrientInt(totalNutrients.fats)}g
              {target?.fats ? (
                <span className={styles.targetSubtext}>
                  {' '}/ {formatNutrientInt(target.fats)}
                </span>
              ) : null}
            </span>
            {target?.fats ? (
              <div className={styles.macroProgressBarTrack}>
                <div
                  className={`${styles.macroProgressBarFill} ${styles.fatsBarFill}`}
                  style={{
                    width: `${Math.min(
                      Math.round((totalNutrients.fats / target.fats) * 100),
                      100
                    )}%`,
                  }}
                />
              </div>
            ) : null}
          </div>

          <div className={styles.macroBox}>
            <span className={styles.macroLabel}>Fiber</span>
            <span className={`${styles.macroValSmall} ${styles.fiberColor}`}>
              {formatNutrientInt(totalNutrients.fiber)}g
              {target?.fiber ? (
                <span className={styles.targetSubtext}>
                  {' '}/ {formatNutrientInt(target.fiber)}
                </span>
              ) : null}
            </span>
            {target?.fiber ? (
              <div className={styles.macroProgressBarTrack}>
                <div
                  className={`${styles.macroProgressBarFill} ${styles.fiberBarFill}`}
                  style={{
                    width: `${Math.min(
                      Math.round((totalNutrients.fiber / target.fiber) * 100),
                      100
                    )}%`,
                  }}
                />
              </div>
            ) : null}
          </div>
        </div>
      </section>

      {/* 2. Textarea with Highlight Backdrop & Cursor Fuzzy Suggestions */}
      <section className={styles.diarySection}>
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

        <div className={styles.diaryLayout}>
          {/* Textarea Container with Shadow Highlight Backdrop */}
          <div className={styles.editorContainer}>
            <div ref={backdropRef} className={styles.backdrop} aria-hidden="true">
              {(() => {
                // High confidence threshold is 75%
                const isCursorHighConfidence =
                  cursorMatches.length > 0 && (cursorMatches[0].score ?? 100) >= 75

                // All parsed food segments in the text input
                const allSegments = getAllFoodSegments(textInput)

                interface BackdropSpan {
                  startIndex: number
                  endIndex: number
                  className: string
                }

                const backdropSpans: BackdropSpan[] = []

                allSegments.forEach((seg) => {
                  const isActive =
                    isTextareaFocused &&
                    activeSegment &&
                    activeSegment.startIndex >= 0 &&
                    Math.max(activeSegment.startIndex, seg.startIndex) <
                      Math.min(activeSegment.endIndex, seg.endIndex)

                  if (isActive) {
                    backdropSpans.push({
                      startIndex: seg.startIndex,
                      endIndex: seg.endIndex,
                      className: isCursorHighConfidence
                        ? styles.activeFoodMark
                        : styles.lowConfidenceActiveMark,
                    })
                  } else {
                    const dayItem = dayData?.items?.[seg.index]
                    // Highlight in yellow if food item has low confidence or is unmatched
                    if (dayItem && dayItem.food_id == null) {
                      backdropSpans.push({
                        startIndex: seg.startIndex,
                        endIndex: seg.endIndex,
                        className: styles.lowConfidenceMark,
                      })
                    }
                  }
                })

                // Handle active cursor segment fallback if not matched to an existing allSegments entry
                if (
                  isTextareaFocused &&
                  activeSegment &&
                  activeSegment.startIndex >= 0 &&
                  !backdropSpans.some(
                    (s) =>
                      Math.max(s.startIndex, activeSegment.startIndex) <
                      Math.min(s.endIndex, activeSegment.endIndex)
                  )
                ) {
                  backdropSpans.push({
                    startIndex: activeSegment.startIndex,
                    endIndex: activeSegment.endIndex,
                    className: isCursorHighConfidence
                      ? styles.activeFoodMark
                      : styles.lowConfidenceActiveMark,
                  })
                }

                backdropSpans.sort((a, b) => a.startIndex - b.startIndex)

                const elements: React.ReactNode[] = []
                let lastIndex = 0

                for (let i = 0; i < backdropSpans.length; i++) {
                  const span = backdropSpans[i]
                  if (span.startIndex > lastIndex) {
                    elements.push(
                      <span key={`text-${lastIndex}`}>
                        {textInput.slice(lastIndex, span.startIndex)}
                      </span>
                    )
                  }
                  elements.push(
                    <mark
                      key={`mark-${span.startIndex}-${i}`}
                      className={span.className}
                    >
                      {textInput.slice(span.startIndex, span.endIndex)}
                    </mark>
                  )
                  lastIndex = Math.max(lastIndex, span.endIndex)
                }

                if (lastIndex < textInput.length) {
                  elements.push(
                    <span key={`text-${lastIndex}`}>
                      {textInput.slice(lastIndex)}
                    </span>
                  )
                }

                return elements.length > 0 ? elements : <span>{textInput}</span>
              })()}
            </div>

            <textarea
              ref={textareaRef}
              className={styles.textarea}
              value={textInput}
              onChange={handleTextChange}
              onKeyUp={handleCursorActivity}
              onClick={handleCursorActivity}
              onFocus={() => {
                setIsTextareaFocused(true)
                handleCursorActivity()
              }}
              onBlur={() => {
                setIsTextareaFocused(false)
              }}
              onScroll={handleScroll}
              placeholder="Type what you ate with weights (e.g. 100g potatoes, 130 grams of pasta, chocolate 12g). Saves automatically after 1s."
              disabled={isLoadingDay}
            />
          </div>

          {/* Live fuzzy matching suggestions to the right of the textarea (sliding animation) */}
          <div
            className={`${styles.cursorSuggestionsContainer} ${
              isSuggestionsOpen ? styles.cursorSuggestionsVisible : ''
            }`}
            aria-hidden={!isSuggestionsOpen}
            onMouseDown={(e) => e.preventDefault()}
          >
            <div className={styles.cursorSuggestionsCard}>
              <div className={styles.cursorSuggestionsHeader}>
                <span className={styles.cursorQueryLabel}>
                  Suggestions for <strong>&ldquo;{displayCandidate}&rdquo;</strong>:
                </span>
              </div>

              {cursorMatches.length === 0 ? (
                <span className={styles.noMatchesText}>
                  {isSearchingSuggestions
                    ? 'Searching catalog...'
                    : 'No match found in catalog. You can add it in Foods tab.'}
                </span>
              ) : (
                <div className={styles.cursorMatchesList}>
                  {cursorMatches.map((food, idx) => {
                    const isBestMatch = idx === 0
                    const isConfidenceHigh = (food.score ?? 100) >= 75
                    return (
                      <button
                        key={food.id}
                        type="button"
                        className={`${styles.cursorMatchPill} ${
                          isBestMatch && isConfidenceHigh ? styles.cursorMatchPillBest : ''
                        } ${!isConfidenceHigh ? styles.cursorMatchPillLowConfidence : ''}`}
                        onClick={() => handleSelectCursorMatch(food)}
                        title={
                          isBestMatch && isConfidenceHigh
                            ? `Best high-confidence match: ${food.description} (${food.calories_100g} kcal/100g)`
                            : !isConfidenceHigh
                            ? `Low confidence match (${food.score ? Math.round(food.score) : 0}%): ${food.description} (${food.calories_100g} kcal/100g)`
                            : `Click to insert ${food.description} (${food.calories_100g} kcal/100g)`
                        }
                      >
                        <div className={styles.pillLeft}>
                          <span className={styles.pillName}>{food.description}</span>
                          {isBestMatch && isConfidenceHigh && (
                            <span className={styles.bestMatchBadge}>✓ Best match</span>
                          )}
                          {!isConfidenceHigh && (
                            <span className={styles.lowConfidenceBadge}>
                              Low match {food.score ? `(${Math.round(food.score)}%)` : ''}
                            </span>
                          )}
                        </div>
                        <span className={styles.pillCalories}>{food.calories_100g} kcal</span>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 3. Nutrient Breakdown Table BELOW Textarea */}
      <section className={styles.breakdownSection}>
        <div className={styles.tableHeaderArea}>
          <h3 className={styles.cardTitle}>Item Breakdown</h3>
        </div>

        {(() => {
          const matchedItems = (dayData?.items || [])
            .map((item, originalIndex) => ({ ...item, originalIndex }))
            .filter((item) => Boolean(item.food_id))

          if (matchedItems.length === 0) {
            return (
              <p className={styles.emptyState}>No matched items for this day yet.</p>
            )
          }

          return (
            <div className={styles.tableWrapper}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th>Food Description</th>
                    <th>Amount</th>
                    <th className={styles.thCalorie}>Calories</th>
                    <th className={styles.thCarbs}>Carbs</th>
                    <th className={styles.thProtein}>Protein</th>
                    <th className={styles.thFats}>Fats</th>
                    <th className={styles.thFiber}>Fiber</th>
                  </tr>
                </thead>
                <tbody>
                  {matchedItems.map((item) => {
                    const suggestions = item.suggestions || []

                    // Calculate percentages relative to the daily totals
                    const calPct =
                      item.nutrients && totalNutrients.calories > 0
                        ? Math.min(100, Math.round((item.nutrients.calories / totalNutrients.calories) * 100))
                        : 0

                    const carbsPct =
                      item.nutrients && totalNutrients.carbs > 0
                        ? Math.min(100, Math.round((item.nutrients.carbs / totalNutrients.carbs) * 100))
                        : 0

                    const proteinPct =
                      item.nutrients && totalNutrients.protein > 0
                        ? Math.min(100, Math.round((item.nutrients.protein / totalNutrients.protein) * 100))
                        : 0

                    const fatsPct =
                      item.nutrients && totalNutrients.fats > 0
                        ? Math.min(100, Math.round((item.nutrients.fats / totalNutrients.fats) * 100))
                        : 0

                    const fiberPct =
                      item.nutrients && totalNutrients.fiber > 0
                        ? Math.min(100, Math.round((item.nutrients.fiber / totalNutrients.fiber) * 100))
                        : 0

                    return (
                      <tr key={item.id ?? item.originalIndex}>
                        <td className={styles.foodName}>
                          {item.description || item.raw_description || 'Unknown item'}
                          {suggestions.length > 0 && (
                            <div className={styles.unmatchedBox}>
                              <div className={styles.suggestionRow}>
                                <span>Alternatives:</span>
                                {suggestions.map((s) => (
                                  <button
                                    key={s.id}
                                    type="button"
                                    className={styles.suggestionPill}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      handleAcceptSuggestion(
                                        item.originalIndex,
                                        item.raw_description || item.description || '',
                                        s.description
                                      )
                                    }}
                                  >
                                    {s.description}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </td>
                        <td>{item.grams}g</td>

                        {/* Calories */}
                        <td>
                          {item.nutrients ? (
                            <div className={styles.cellProgressWrapper}>
                              <div className={styles.cellValueRow}>
                                <span className={styles.calorieCell}>
                                  {Math.round(item.nutrients.calories)} kcal
                                </span>
                              </div>
                              <div className={styles.cellProgressBarTrack}>
                                <div
                                  className={`${styles.cellProgressBarFill} ${styles.calorieProgressFill}`}
                                  style={{ width: `${calPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* Carbs */}
                        <td>
                          {item.nutrients ? (
                            <div className={styles.cellProgressWrapper}>
                              <div className={styles.cellValueRow}>
                                <span className={styles.carbsCell}>
                                  {formatNutrientInt(item.nutrients.carbs)} g
                                </span>
                              </div>
                              <div className={styles.cellProgressBarTrack}>
                                <div
                                  className={`${styles.cellProgressBarFill} ${styles.carbsProgressFill}`}
                                  style={{ width: `${carbsPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* Protein */}
                        <td>
                          {item.nutrients ? (
                            <div className={styles.cellProgressWrapper}>
                              <div className={styles.cellValueRow}>
                                <span className={styles.proteinCell}>
                                  {formatNutrientInt(item.nutrients.protein)} g
                                </span>
                              </div>
                              <div className={styles.cellProgressBarTrack}>
                                <div
                                  className={`${styles.cellProgressBarFill} ${styles.proteinProgressFill}`}
                                  style={{ width: `${proteinPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* Fats */}
                        <td>
                          {item.nutrients ? (
                            <div className={styles.cellProgressWrapper}>
                              <div className={styles.cellValueRow}>
                                <span className={styles.fatsCell}>
                                  {formatNutrientInt(item.nutrients.fats)} g
                                </span>
                              </div>
                              <div className={styles.cellProgressBarTrack}>
                                <div
                                  className={`${styles.cellProgressBarFill} ${styles.fatsProgressFill}`}
                                  style={{ width: `${fatsPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>

                        {/* Fiber */}
                        <td>
                          {item.nutrients ? (
                            <div className={styles.cellProgressWrapper}>
                              <div className={styles.cellValueRow}>
                                <span className={styles.fiberCell}>
                                  {formatNutrientInt(item.nutrients.fiber)} g
                                </span>
                              </div>
                              <div className={styles.cellProgressBarTrack}>
                                <div
                                  className={`${styles.cellProgressBarFill} ${styles.fiberProgressFill}`}
                                  style={{ width: `${fiberPct}%` }}
                                />
                              </div>
                            </div>
                          ) : (
                            '-'
                          )}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )
        })()}
      </section>

      {/* Weight Logging Modal */}
      {isWeightModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsWeightModalOpen(false)
          }}
        >
          <div className={styles.modalContent} role="dialog" aria-modal="true">
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Log Weight</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={() => setIsWeightModalOpen(false)}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <p className={styles.modalSubtitle}>
              Log weight entry for <strong>{currentDay}</strong>
            </p>

            <form onSubmit={handleAddWeight} className={styles.modalForm}>
              <div className={styles.fieldGroup}>
                <label htmlFor="modalWeight">Weight (kg)</label>
                <input
                  id="modalWeight"
                  type="number"
                  step="0.1"
                  min="0"
                  placeholder="e.g. 75.5"
                  value={newWeightInput}
                  onChange={(e) => setNewWeightInput(e.target.value)}
                  autoFocus
                  required
                />
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={() => setIsWeightModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={!newWeightInput || addWeightMutation.isPending}
                >
                  {addWeightMutation.isPending ? 'Saving...' : 'Save weight'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
