import { useState, useEffect } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { getTodayString } from '../utils/date'
import type { WeightRecord } from '../types'
import styles from './LogWeightModal.module.css'

export type ClothingOption = 'naked' | 'light' | 'full'

export const CLOTHING_OFFSETS: Record<ClothingOption, number> = {
  naked: 0.0,
  light: 0.5,
  full: 1.0,
}

export interface LogWeightModalProps {
  isOpen: boolean
  onClose: () => void
  initialDay?: string
  showDatePicker?: boolean
  onSuccess?: () => void
}

export function LogWeightModal({
  isOpen,
  onClose,
  initialDay,
  showDatePicker = true,
  onSuccess,
}: LogWeightModalProps) {
  const queryClient = useQueryClient()
  const [modalDay, setModalDay] = useState(initialDay || getTodayString)
  const [modalWeight, setModalWeight] = useState('')
  const [clothingOption, setClothingOption] = useState<ClothingOption>('naked')

  // Synchronize state whenever modal is opened
  useEffect(() => {
    if (isOpen) {
      setModalDay(initialDay || getTodayString())
      setModalWeight('')
      setClothingOption('naked')
    }
  }, [isOpen, initialDay])

  // Close on Escape key press
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  const addWeightMutation = useMutation({
    mutationFn: async (payload: { day: string; weight_kg: number }) => {
      const res = await api.post<WeightRecord>('/weights', payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weights'] })
      onSuccess?.()
      onClose()
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const rawVal = parseFloat(modalWeight)
    if (!isNaN(rawVal) && rawVal > 0 && modalDay) {
      const offset = CLOTHING_OFFSETS[clothingOption]
      const netWeight = Math.max(0.1, Math.round((rawVal - offset) * 10) / 10)
      addWeightMutation.mutate({ day: modalDay, weight_kg: netWeight })
    }
  }

  if (!isOpen) return null

  const rawWeightNum = parseFloat(modalWeight)
  const offset = CLOTHING_OFFSETS[clothingOption]
  const netWeightPreview =
    !isNaN(rawWeightNum) && rawWeightNum > 0
      ? Math.max(0.1, Math.round((rawWeightNum - offset) * 10) / 10)
      : null

  return (
    <div
      className={styles.modalOverlay}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={styles.modalContent} role="dialog" aria-modal="true">
        <div className={styles.modalHeader}>
          <h3 className={styles.modalTitle}>Log Weight</h3>
          <button
            type="button"
            className={styles.closeBtn}
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>
        <p className={styles.modalSubtitle}>
          {showDatePicker ? (
            'Record a new body weight measurement'
          ) : (
            <>
              Log weight entry for <strong>{modalDay}</strong>
            </>
          )}
        </p>

        <form onSubmit={handleSubmit} className={styles.modalForm}>
          {showDatePicker && (
            <div className={styles.fieldGroup}>
              <label htmlFor="logDay">Date</label>
              <input
                id="logDay"
                type="date"
                value={modalDay}
                onChange={(e) => setModalDay(e.target.value)}
                required
              />
            </div>
          )}

          <div className={styles.fieldGroup}>
            <label htmlFor="logWeight">Weight (kg)</label>
            <input
              id="logWeight"
              type="number"
              step="0.1"
              min="0"
              placeholder="e.g. 75.5"
              value={modalWeight}
              onChange={(e) => setModalWeight(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className={styles.fieldGroup}>
            <label>Clothing</label>
            <div className={styles.clothingOptionsGrid}>
              <button
                type="button"
                className={`${styles.clothingOptionBtn} ${
                  clothingOption === 'naked' ? styles.clothingOptionActive : ''
                }`}
                onClick={() => setClothingOption('naked')}
              >
                <span className={styles.clothingLabel}>Naked</span>
                <span className={styles.clothingOffset}>0 kg</span>
              </button>
              <button
                type="button"
                className={`${styles.clothingOptionBtn} ${
                  clothingOption === 'light' ? styles.clothingOptionActive : ''
                }`}
                onClick={() => setClothingOption('light')}
              >
                <span className={styles.clothingLabel}>Light clothing</span>
                <span className={styles.clothingOffset}>-0.5 kg</span>
              </button>
              <button
                type="button"
                className={`${styles.clothingOptionBtn} ${
                  clothingOption === 'full' ? styles.clothingOptionActive : ''
                }`}
                onClick={() => setClothingOption('full')}
              >
                <span className={styles.clothingLabel}>Full clothing</span>
                <span className={styles.clothingOffset}>-1.0 kg</span>
              </button>
            </div>
          </div>

          {netWeightPreview !== null && clothingOption !== 'naked' && (
            <div className={styles.adjustedWeightNotice}>
              Net weight to record: <strong>{netWeightPreview} kg</strong>
              <span className={styles.offsetSubtext}>(-{offset} kg offset)</span>
            </div>
          )}

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.cancelBtn}
              onClick={onClose}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.submitBtn}
              disabled={!modalWeight || addWeightMutation.isPending}
            >
              {addWeightMutation.isPending ? 'Saving...' : 'Save weight'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

