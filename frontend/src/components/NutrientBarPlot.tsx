import { useState } from 'react'
import { formatMonthDay, formatFriendlyDate } from '../utils/date'
import styles from './NutrientBarPlot.module.css'

export interface NutrientDataPoint {
  day: string
  value: number
  hasLog: boolean
}

interface NutrientBarPlotProps {
  title: string
  unit: string
  color: string
  targetColor?: string
  target?: number | null
  data: NutrientDataPoint[]
}

export function NutrientBarPlot({
  title,
  unit,
  color,
  targetColor = '#dc2626',
  target,
  data,
}: NutrientBarPlotProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  // Calculate statistics
  const nonZeroEntries = data.filter((d) => d.hasLog && d.value > 0)
  const average =
    nonZeroEntries.length > 0
      ? nonZeroEntries.reduce((acc, d) => acc + d.value, 0) / nonZeroEntries.length
      : 0

  const maxDataVal = Math.max(...data.map((d) => d.value), 0)
  const effectiveMax = Math.max(maxDataVal, target || 0)

  // Determine a clean upper bound for the Y-axis
  const rawMax = effectiveMax > 0 ? effectiveMax * 1.18 : 100
  const yMax = Math.ceil(rawMax / 10) * 10 || 100

  // SVG Coordinates
  const svgWidth = 540
  const svgHeight = 220
  const padLeft = 45
  const padRight = 20
  const padTop = 25
  const padBottom = 28
  const chartWidth = svgWidth - padLeft - padRight
  const chartHeight = svgHeight - padTop - padBottom

  const getYCoord = (val: number) => {
    const ratio = Math.min(val / yMax, 1)
    return padTop + chartHeight - ratio * chartHeight
  }

  // Calculate horizontal target line position if target is set
  const hasTarget = typeof target === 'number' && target > 0
  const targetY = hasTarget ? getYCoord(target) : null

  // Slot and bar sizing
  const numBars = Math.max(data.length, 1)
  const slotWidth = chartWidth / numBars
  const barWidth = Math.min(28, Math.max(8, slotWidth * 0.65))

  // Grid tick levels
  const yTicks = [
    { val: 0, y: padTop + chartHeight },
    { val: Math.round(yMax / 2), y: getYCoord(yMax / 2) },
    { val: Math.round(yMax), y: padTop },
  ]

  const activePoint = hoveredIndex !== null ? data[hoveredIndex] : null

  return (
    <div className={styles.chartCard}>
      <div className={styles.chartHeader}>
        <div className={styles.titleArea}>
          <span className={styles.colorIndicator} style={{ backgroundColor: color }} />
          <h3 className={styles.chartTitle}>{title}</h3>
        </div>

        <div className={styles.metaStats}>
          <div className={styles.metaItem}>
            <span className={styles.metaLabel}>Average:</span>
            <span className={styles.metaVal}>
              {Math.round(average)} {unit}
            </span>
          </div>

          {hasTarget ? (
            <span className={`${styles.targetBadge} ${styles.hasTargetBadge}`}>
              Target: {Math.round(target)} {unit}
            </span>
          ) : (
            <span className={styles.targetBadge}>No target set</span>
          )}
        </div>
      </div>

      <div className={styles.svgWrapper}>
        {activePoint && (
          <div className={styles.tooltipBox}>
            <span className={styles.tooltipDate}>{formatFriendlyDate(activePoint.day)}</span>
            <span className={styles.tooltipValue}>
              {Math.round(activePoint.value)} {unit}
            </span>
            {hasTarget && (
              <span className={styles.tooltipTarget}>
                {Math.round((activePoint.value / target) * 100)}% of target
              </span>
            )}
          </div>
        )}

        <svg
          className={styles.chartSvg}
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="xMidYMid meet"
          aria-label={`${title} bar plot`}
        >
          {/* Y-axis horizontal grid lines and labels */}
          {yTicks.map((tick, i) => (
            <g key={i}>
              <line
                x1={padLeft}
                y1={tick.y}
                x2={padLeft + chartWidth}
                y2={tick.y}
                className={styles.gridLine}
              />
              <text
                x={padLeft - 6}
                y={tick.y + 3}
                textAnchor="end"
                className={styles.axisTickText}
              >
                {tick.val}
              </text>
            </g>
          ))}

          {/* Target Reference Line */}
          {hasTarget && targetY !== null && (
            <g>
              <line
                x1={padLeft}
                y1={targetY}
                x2={padLeft + chartWidth}
                y2={targetY}
                stroke={targetColor}
                className={styles.targetLine}
              />
              <text
                x={padLeft + chartWidth}
                y={targetY - 5}
                textAnchor="end"
                fill={targetColor}
                className={styles.targetText}
              >
                Target: {Math.round(target)} {unit}
              </text>
            </g>
          )}

          {/* Base bottom axis line */}
          <line
            x1={padLeft}
            y1={padTop + chartHeight}
            x2={padLeft + chartWidth}
            y2={padTop + chartHeight}
            className={styles.axisBaseLine}
          />

          {/* Daily Bars */}
          {data.map((d, idx) => {
            const barX = padLeft + idx * slotWidth + (slotWidth - barWidth) / 2
            const barCenterX = padLeft + idx * slotWidth + slotWidth / 2
            const barY = getYCoord(d.value)
            const height = Math.max(0, padTop + chartHeight - barY)
            const isHovered = hoveredIndex === idx

            // Only show every X-axis label or every other depending on count
            const showLabel =
              data.length <= 14 || idx % 2 === 0 || idx === data.length - 1

            return (
              <g key={d.day}>
                {/* Invisible hover capture rect */}
                <rect
                  x={padLeft + idx * slotWidth}
                  y={padTop}
                  width={slotWidth}
                  height={chartHeight + padBottom}
                  fill="transparent"
                  onMouseEnter={() => setHoveredIndex(idx)}
                  onMouseLeave={() => setHoveredIndex(null)}
                />

                {/* Visible Data Bar */}
                {height > 0 && (
                  <rect
                    x={barX}
                    y={barY}
                    width={barWidth}
                    height={height}
                    rx="3"
                    ry="3"
                    fill={color}
                    opacity={isHovered ? 1 : d.hasLog ? 0.85 : 0.25}
                    className={styles.barRect}
                    onMouseEnter={() => setHoveredIndex(idx)}
                    onMouseLeave={() => setHoveredIndex(null)}
                  />
                )}

                {/* X-axis date tick label */}
                {showLabel && (
                  <text
                    x={barCenterX}
                    y={padTop + chartHeight + 16}
                    textAnchor="middle"
                    className={styles.axisTickText}
                  >
                    {formatMonthDay(d.day)}
                  </text>
                )}
              </g>
            )
          })}
        </svg>
      </div>
    </div>
  )
}
