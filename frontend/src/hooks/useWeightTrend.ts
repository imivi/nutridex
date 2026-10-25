import { useMemo } from 'react'
import type { WeightRecord } from '../types'

export interface WeightTrendResult {
  labels: string[]
  scatterData: (number | null)[]
  trendData: (number | null)[]
  projectionData: (number | null)[]
  currentTrend: number | null
  weeklyRate: number | null
  projected30d: number | null
  low: number
  high: number
  hasData: boolean
  hasMultiplePoints: boolean
  singleRecord: WeightRecord | null
}

const ALPHA_BASE = 0.15
const PROJECTION_DAYS = 30
const EVALUATION_WINDOW_DAYS = 30

/**
 * Computes Zero-Phase (Bidirectional) Single Exponential Smoothing.
 * Running forward and backward passes eliminates causal phase lag,
 * ensuring the trend curve passes directly through descending/ascending data.
 */
export function calculateZeroPhaseSES(
  sorted: WeightRecord[],
  alphaBase = ALPHA_BASE
): number[] {
  const n = sorted.length
  if (n === 0) return []
  if (n === 1) return [sorted[0].weight_kg]

  // Forward pass
  const fwd: number[] = new Array(n)
  fwd[0] = sorted[0].weight_kg
  let prevTime = new Date(sorted[0].created_at || sorted[0].day).getTime()

  for (let i = 1; i < n; i++) {
    const timeMs = new Date(sorted[i].created_at || sorted[i].day).getTime()
    const elapsedDays = Math.max((timeMs - prevTime) / (1000 * 60 * 60 * 24), 0.05)
    const alpha = 1.0 - Math.pow(1.0 - alphaBase, elapsedDays)
    fwd[i] = alpha * sorted[i].weight_kg + (1.0 - alpha) * fwd[i - 1]
    prevTime = timeMs
  }

  // Backward pass
  const bwd: number[] = new Array(n)
  bwd[n - 1] = sorted[n - 1].weight_kg
  let nextTime = new Date(sorted[n - 1].created_at || sorted[n - 1].day).getTime()

  for (let i = n - 2; i >= 0; i--) {
    const timeMs = new Date(sorted[i].created_at || sorted[i].day).getTime()
    const elapsedDays = Math.max((nextTime - timeMs) / (1000 * 60 * 60 * 24), 0.05)
    const alpha = 1.0 - Math.pow(1.0 - alphaBase, elapsedDays)
    bwd[i] = alpha * sorted[i].weight_kg + (1.0 - alpha) * bwd[i + 1]
    nextTime = timeMs
  }

  // Average of forward and backward passes
  return fwd.map((val, i) => (val + bwd[i]) / 2.0)
}

/**
 * Calculates the slope (rate of change in kg/day) using Ordinary Least Squares (OLS)
 * simple linear regression over recent smoothed trend points (README:L67-L72).
 */
export function calculateOLSSlope(
  sorted: WeightRecord[],
  trendPoints: number[],
  windowDays = EVALUATION_WINDOW_DAYS
): number | null {
  const n = sorted.length
  if (n < 2) return null

  const lastTimeMs = new Date(sorted[n - 1].created_at || sorted[n - 1].day).getTime()
  const windowCutoff = lastTimeMs - windowDays * 86400000

  const recentIndices = sorted
    .map((_, i) => i)
    .filter((i) => {
      const t = new Date(sorted[i].created_at || sorted[i].day).getTime()
      return t >= windowCutoff
    })

  const evalIndices = recentIndices.length >= 2 ? recentIndices : sorted.map((_, i) => i)
  const t0 = new Date(sorted[evalIndices[0]].created_at || sorted[evalIndices[0]].day).getTime()

  const xs = evalIndices.map(
    (i) => (new Date(sorted[i].created_at || sorted[i].day).getTime() - t0) / 86400000
  )
  const ys = evalIndices.map((i) => trendPoints[i])
  const nEval = xs.length

  const sumX = xs.reduce((acc, x) => acc + x, 0)
  const sumY = ys.reduce((acc, y) => acc + y, 0)
  const sumXY = xs.reduce((acc, x, i) => acc + x * ys[i], 0)
  const sumX2 = xs.reduce((acc, x) => acc + x * x, 0)
  const denom = nEval * sumX2 - sumX * sumX

  return denom !== 0 ? (nEval * sumXY - sumX * sumY) / denom : 0
}

/**
 * Custom hook to prepare historical data, Zero-Phase SES smoothing,
 * and next 30-day linear projection for Chartist.
 */
export function useWeightTrend(weights: WeightRecord[]): WeightTrendResult {
  // Sort entries chronologically (oldest to newest)
  const sorted = useMemo(() => {
    return [...weights].sort((a, b) => {
      const tA = new Date(a.created_at || a.day).getTime()
      const tB = new Date(b.created_at || b.day).getTime()
      return tA - tB
    })
  }, [weights])

  return useMemo(() => {
    const n = sorted.length
    if (n === 0) {
      return {
        labels: [],
        scatterData: [],
        trendData: [],
        projectionData: [],
        currentTrend: null,
        weeklyRate: null,
        projected30d: null,
        low: 0,
        high: 100,
        hasData: false,
        hasMultiplePoints: false,
        singleRecord: null,
      }
    }

    if (n === 1) {
      const single = sorted[0]
      const label = (() => {
        const d = new Date(single.created_at || single.day)
        return `${String(d.getMonth() + 1).padStart(2, '0')}/${String(d.getDate()).padStart(2, '0')}`
      })()

      return {
        labels: [label],
        scatterData: [single.weight_kg],
        trendData: [single.weight_kg],
        projectionData: [],
        currentTrend: single.weight_kg,
        weeklyRate: null,
        projected30d: null,
        low: Math.floor(single.weight_kg - 1),
        high: Math.ceil(single.weight_kg + 1),
        hasData: true,
        hasMultiplePoints: false,
        singleRecord: single,
      }
    }

    // 1. Zero-phase Exponential Smoothing
    const trendPoints = calculateZeroPhaseSES(sorted, ALPHA_BASE)

    // 2. Format historical date labels ("MM/DD")
    const formattedLabels = sorted.map((record) => {
      const d = new Date(record.created_at || record.day)
      const month = String(d.getMonth() + 1).padStart(2, '0')
      const day = String(d.getDate()).padStart(2, '0')
      return `${month}/${day}`
    })

    // 3. Slope and weekly rate of change
    const slope = calculateOLSSlope(sorted, trendPoints, EVALUATION_WINDOW_DAYS)
    const weeklyRate = slope !== null ? slope * 7.0 : null

    // 4. 30-day projection (extrapolated from smoothed trend, README:L73-L75)
    const projectionLabels: string[] = []
    const projectionSeriesData: (number | null)[] = []
    let projected30dWeight: number | null = null

    if (slope !== null) {
      const lastRecordDate = new Date(sorted[n - 1].created_at || sorted[n - 1].day)
      const st = trendPoints[n - 1]

      for (let k = 1; k <= PROJECTION_DAYS; k++) {
        const futDate = new Date(lastRecordDate.getTime() + k * 86400000)
        const futMonth = String(futDate.getMonth() + 1).padStart(2, '0')
        const futDay = String(futDate.getDate()).padStart(2, '0')
        projectionLabels.push(`${futMonth}/${futDay}`)
      }

      // Projection anchors seamlessly at index n - 1 (current trend point)
      for (let i = 0; i < n - 1; i++) {
        projectionSeriesData.push(null)
      }
      projectionSeriesData.push(Number(st.toFixed(2)))

      for (let k = 1; k <= PROJECTION_DAYS; k++) {
        const yHat = st + slope * k
        projectionSeriesData.push(Number(yHat.toFixed(2)))
      }

      projected30dWeight = st + slope * PROJECTION_DAYS
    }

    const allLabels = [...formattedLabels, ...projectionLabels]
    const paddedScatterData: (number | null)[] = [
      ...sorted.map((r) => r.weight_kg),
      ...new Array(projectionLabels.length).fill(null),
    ]
    const paddedTrendData: (number | null)[] = [
      ...trendPoints.map((v) => Number(v.toFixed(2))),
      ...new Array(projectionLabels.length).fill(null),
    ]

    // 5. Determine vertical scale bounds
    const validValues = [
      ...sorted.map((r) => r.weight_kg),
      ...trendPoints,
      ...(projected30dWeight !== null ? [projected30dWeight] : []),
    ]
    const minVal = Math.min(...validValues)
    const maxVal = Math.max(...validValues)

    return {
      labels: allLabels,
      scatterData: paddedScatterData,
      trendData: paddedTrendData,
      projectionData: projectionSeriesData,
      currentTrend: trendPoints[n - 1],
      weeklyRate,
      projected30d: projected30dWeight,
      low: Math.floor(minVal - 0.5),
      high: Math.ceil(maxVal + 0.5),
      hasData: true,
      hasMultiplePoints: true,
      singleRecord: null,
    }
  }, [sorted])
}

