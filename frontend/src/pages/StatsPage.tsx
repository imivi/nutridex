import { useState } from 'react'
import { Link } from 'wouter'
import { useQuery } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../store/authStore'
import { getTodayString, shiftDateString, formatFriendlyDate } from '../utils/date'
import type { DailyNutrientStat, TargetRecord } from '../types'
import { NutrientBarPlot } from '../components/NutrientBarPlot'
import styles from './StatsPage.module.css'

export function StatsPage() {
  const { user } = useAuth()
  const [rangeDays, setRangeDays] = useState<7 | 14 | 30>(7)

  const endDay = getTodayString()
  const startDay = shiftDateString(endDay, -(rangeDays - 1))

  // Fetch daily nutrient statistics for the selected time window
  const { data: stats = [], isLoading } = useQuery<DailyNutrientStat[]>({
    queryKey: ['dailyStats', rangeDays, startDay, endDay, user?.id],
    queryFn: async () => {
      const res = await api.get<DailyNutrientStat[]>('/logs/stats', {
        params: {
          start_day: startDay,
          end_day: endDay,
        },
      })
      return res.data
    },
    enabled: !!user,
  })

  // Fetch daily user targets
  const { data: target } = useQuery<TargetRecord>({
    queryKey: ['targets', user?.id],
    queryFn: async () => {
      const res = await api.get<TargetRecord>('/targets')
      return res.data
    },
    enabled: !!user,
  })

  if (!user) {
    return (
      <div className={styles.authNotice}>
        <h2>Sign in required</h2>
        <p>Please log in to view nutrition statistics, trends, and target comparisons.</p>
        <Link href="/login" className={styles.primaryLink}>
          Go to Sign In
        </Link>
      </div>
    )
  }

  // Prepare series data for individual nutrient bar plots
  const caloriePoints = stats.map((s) => ({
    day: s.day,
    value: s.calories,
    hasLog: s.has_log,
  }))

  const proteinPoints = stats.map((s) => ({
    day: s.day,
    value: s.protein,
    hasLog: s.has_log,
  }))

  const carbPoints = stats.map((s) => ({
    day: s.day,
    value: s.carbs,
    hasLog: s.has_log,
  }))

  const fatPoints = stats.map((s) => ({
    day: s.day,
    value: s.fats,
    hasLog: s.has_log,
  }))

  const fiberPoints = stats.map((s) => ({
    day: s.day,
    value: s.fiber,
    hasLog: s.has_log,
  }))

  // Summary KPI averages (only counting days with logged data)
  const loggedDays = stats.filter((s) => s.has_log)
  const daysLoggedCount = loggedDays.length

  const avgCalories =
    daysLoggedCount > 0
      ? Math.round(loggedDays.reduce((acc, s) => acc + s.calories, 0) / daysLoggedCount)
      : 0

  const avgProtein =
    daysLoggedCount > 0
      ? Math.round(loggedDays.reduce((acc, s) => acc + s.protein, 0) / daysLoggedCount)
      : 0

  const avgCarbs =
    daysLoggedCount > 0
      ? Math.round(loggedDays.reduce((acc, s) => acc + s.carbs, 0) / daysLoggedCount)
      : 0

  const avgFats =
    daysLoggedCount > 0
      ? Math.round(loggedDays.reduce((acc, s) => acc + s.fats, 0) / daysLoggedCount)
      : 0

  const avgFiber =
    daysLoggedCount > 0
      ? Math.round(loggedDays.reduce((acc, s) => acc + s.fiber, 0) / daysLoggedCount)
      : 0

  return (
    <div className={styles.pageContainer}>
      {/* Header and Time Range Selector */}
      <div className={styles.headerSection}>
        <div>
          <h1 className={styles.pageTitle}>Nutrition Statistics</h1>
          <p className={styles.pageSubtitle}>
            {formatFriendlyDate(startDay)} – {formatFriendlyDate(endDay)} ({daysLoggedCount} /{' '}
            {rangeDays} days logged)
          </p>
        </div>

        <div className={styles.rangeControls}>
          <button
            type="button"
            className={`${styles.rangeBtn} ${rangeDays === 7 ? styles.rangeBtnActive : ''}`}
            onClick={() => setRangeDays(7)}
          >
            Last 7 Days
          </button>
          <button
            type="button"
            className={`${styles.rangeBtn} ${rangeDays === 14 ? styles.rangeBtnActive : ''}`}
            onClick={() => setRangeDays(14)}
          >
            Last 14 Days
          </button>
          <button
            type="button"
            className={`${styles.rangeBtn} ${rangeDays === 30 ? styles.rangeBtnActive : ''}`}
            onClick={() => setRangeDays(30)}
          >
            Last 30 Days
          </button>
        </div>
      </div>

      {/* KPI Overview Summary Row */}
      <div className={styles.kpiGrid}>
        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Avg Calories</span>
          <div className={styles.kpiValueRow}>
            <span className={`${styles.kpiValue} ${styles.calColor}`}>{avgCalories}</span>
            <span className={styles.kpiTarget}>
              {target?.calories ? `/ ${Math.round(target.calories)} kcal` : 'kcal'}
            </span>
          </div>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Avg Protein</span>
          <div className={styles.kpiValueRow}>
            <span className={`${styles.kpiValue} ${styles.protColor}`}>{avgProtein}g</span>
            <span className={styles.kpiTarget}>
              {target?.protein ? `/ ${Math.round(target.protein)}g` : ''}
            </span>
          </div>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Avg Carbs</span>
          <div className={styles.kpiValueRow}>
            <span className={`${styles.kpiValue} ${styles.carbColor}`}>{avgCarbs}g</span>
            <span className={styles.kpiTarget}>
              {target?.carbs ? `/ ${Math.round(target.carbs)}g` : ''}
            </span>
          </div>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Avg Fats</span>
          <div className={styles.kpiValueRow}>
            <span className={`${styles.kpiValue} ${styles.fatColor}`}>{avgFats}g</span>
            <span className={styles.kpiTarget}>
              {target?.fats ? `/ ${Math.round(target.fats)}g` : ''}
            </span>
          </div>
        </div>

        <div className={styles.kpiCard}>
          <span className={styles.kpiLabel}>Avg Fiber</span>
          <div className={styles.kpiValueRow}>
            <span className={`${styles.kpiValue} ${styles.fibColor}`}>{avgFiber}g</span>
            <span className={styles.kpiTarget}>
              {target?.fiber ? `/ ${Math.round(target.fiber)}g` : ''}
            </span>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className={styles.loadingNotice}>Loading nutrition statistics...</div>
      ) : (
        <>
          {/* Primary Daily Calories Bar Plot with Target Line */}
          <div className={styles.caloriesSection}>
            <NutrientBarPlot
              title="Daily Calories"
              unit="kcal"
              color="#0284c7"
              targetColor="#dc2626"
              target={target?.calories}
              data={caloriePoints}
            />
          </div>

          {/* Macronutrients Grid: Carbs, Protein, Fats, Fiber Bar Plots */}
          <div className={styles.macrosSection}>
            <h2 className={styles.sectionHeading}>Macronutrients & Fiber Breakdown</h2>
            <div className={styles.macrosGrid}>
              <NutrientBarPlot
                title="Protein"
                unit="g"
                color="#dc2626"
                targetColor="#991b1b"
                target={target?.protein}
                data={proteinPoints}
              />

              <NutrientBarPlot
                title="Carbohydrates"
                unit="g"
                color="#d97706"
                targetColor="#b45309"
                target={target?.carbs}
                data={carbPoints}
              />

              <NutrientBarPlot
                title="Fats"
                unit="g"
                color="#7c3aed"
                targetColor="#5b21b6"
                target={target?.fats}
                data={fatPoints}
              />

              <NutrientBarPlot
                title="Fiber"
                unit="g"
                color="#16a34a"
                targetColor="#15803d"
                target={target?.fiber}
                data={fiberPoints}
              />
            </div>
          </div>
        </>
      )}
    </div>
  )
}
