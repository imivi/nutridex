import { useEffect, useRef } from 'react'
import {
  LineChart,
  Interpolation,
  type LineChartData,
  type LineChartOptions,
} from 'chartist'
import type { WeightRecord } from '../types'
import { useWeightTrend } from '../hooks/useWeightTrend'
import styles from './WeightChart.module.css'

interface WeightChartProps {
  weights: WeightRecord[]
}

export function WeightChart({ weights }: WeightChartProps) {
  const chartRef = useRef<HTMLDivElement | null>(null)

  const {
    labels,
    scatterData,
    trendData,
    projectionData,
    currentTrend,
    weeklyRate,
    projected30d,
    low,
    high,
    hasData,
    hasMultiplePoints,
    singleRecord,
  } = useWeightTrend(weights)

  useEffect(() => {
    if (!chartRef.current || !hasData) return

    const data: LineChartData = {
      labels,
      series: [
        {
          name: 'scatter',
          className: 'ct-series-scatter',
          data: scatterData,
        },
        {
          name: 'trend',
          className: 'ct-series-trend',
          data: trendData,
        },
        {
          name: 'projection',
          className: 'ct-series-projection',
          data: projectionData,
        },
      ],
    }

    const options: LineChartOptions = {
      height: 280,
      showLine: false,
      showPoint: false,
      fullWidth: true,
      chartPadding: {
        top: 20,
        right: 25,
        bottom: 10,
        left: 10,
      },
      low,
      high,
      axisX: {
        offset: 25,
        showGrid: true,
        labelInterpolationFnc: (value: any, index: number) => {
          const step = Math.max(1, Math.ceil(labels.length / 8))
          return index % step === 0 || index === labels.length - 1 ? value : null
        },
      },
      axisY: {
        offset: 50,
        showGrid: true,
        onlyInteger: false,
        labelInterpolationFnc: (val: any) => `${val} kg`,
      },
      series: {
        scatter: {
          showLine: false,
          showPoint: true,
        },
        trend: {
          showLine: true,
          showPoint: false,
          lineSmooth: Interpolation.monotoneCubic({
            fillHoles: false,
          }),
        },
        projection: {
          showLine: true,
          showPoint: false,
          lineSmooth: false,
        },
      },
    }

    const chart = new LineChart(chartRef.current, data, options)

    return () => {
      chart.detach()
    }
  }, [labels, scatterData, trendData, projectionData, low, high, hasData])

  if (!hasData) {
    return null
  }

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <div className={styles.titleArea}>
          <h3 className={styles.title}>Weight Trend & Projection</h3>
          <p className={styles.subtitle}>
            Zero-phase Exponential Smoothing (SES) with 30-day linear extrapolation
          </p>
        </div>

        <div className={styles.statsBar}>
          {currentTrend !== null && (
            <div className={styles.statBadge}>
              <span className={styles.statBadgeLabel}>Trend:</span>
              <span className={styles.statBadgeValue}>{currentTrend.toFixed(1)} kg</span>
            </div>
          )}
          {weeklyRate !== null && (
            <div className={styles.statBadge}>
              <span className={styles.statBadgeLabel}>Rate:</span>
              <span
                className={`${styles.statBadgeValue} ${
                  weeklyRate < 0 ? styles.rateLoss : styles.rateGain
                }`}
              >
                {weeklyRate > 0 ? `+${weeklyRate.toFixed(2)}` : weeklyRate.toFixed(2)} kg/week
              </span>
            </div>
          )}
          {projected30d !== null && (
            <div className={styles.statBadge}>
              <span className={styles.statBadgeLabel}>+30d Forecast:</span>
              <span className={styles.statBadgeValue}>{projected30d.toFixed(1)} kg</span>
            </div>
          )}
        </div>
      </div>

      <div className={styles.legend}>
        <span className={styles.legendItem}>
          <span className={styles.legendDot} />
          <span>Logged weight</span>
        </span>
        <span className={styles.legendItem}>
          <span className={styles.legendLine} />
          <span>Smoothed trend</span>
        </span>
        <span className={styles.legendItem}>
          <span className={styles.legendDashedLine} />
          <span>Projected trend (+30 days)</span>
        </span>
      </div>

      {!hasMultiplePoints && singleRecord ? (
        <div className={styles.singlePointNotice}>
          Single reading recorded ({singleRecord.weight_kg} kg on {singleRecord.day}). Log more entries to see the smoothed trend line.
        </div>
      ) : (
        <div className={styles.chartContainer}>
          <div ref={chartRef} />
        </div>
      )}
    </div>
  )
}
