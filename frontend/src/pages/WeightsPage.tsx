import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../store/authStore'
import type { WeightRecord } from '../types'
import { WeightChart } from '../components/WeightChart'
import styles from './WeightsPage.module.css'

function getTodayString() {
  const d = new Date()
  const year = d.getFullYear()
  const month = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function formatTime(createdAt: string): string {
  if (!createdAt) return '-'
  const parts = createdAt.split(/[\sT]/)
  if (parts.length > 1 && parts[1]) {
    return parts[1].slice(0, 5)
  }
  return '-'
}

export function WeightsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [modalDay, setModalDay] = useState(getTodayString)
  const [modalWeight, setModalWeight] = useState('')

  // Query all weights for the logged in user
  const { data: weights = [], isLoading } = useQuery<WeightRecord[]>({
    queryKey: ['weights', user?.id],
    queryFn: async () => {
      const res = await api.get<WeightRecord[]>('/weights')
      return res.data
    },
    enabled: !!user,
  })

  // Add weight mutation
  const addWeightMutation = useMutation({
    mutationFn: async (payload: { day: string; weight_kg: number }) => {
      const res = await api.post<WeightRecord>('/weights', payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weights'] })
      setIsModalOpen(false)
      setModalWeight('')
      setModalDay(getTodayString())
    },
  })

  // Delete weight mutation
  const deleteWeightMutation = useMutation({
    mutationFn: async (weightId: number) => {
      await api.delete(`/weights/${weightId}`)
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['weights'] })
    },
  })

  const handleOpenModal = () => {
    setModalDay(getTodayString())
    setModalWeight('')
    setIsModalOpen(true)
  }

  const handleCloseModal = () => {
    setIsModalOpen(false)
    setModalWeight('')
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const val = parseFloat(modalWeight)
    if (!isNaN(val) && val > 0 && modalDay) {
      addWeightMutation.mutate({ day: modalDay, weight_kg: val })
    }
  }

  if (!user) {
    return (
      <div className={styles.notice}>
        <h2>Sign in required</h2>
        <p>Please sign in to track and view your weight history.</p>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Weights</h2>
          <p className={styles.subtitle}>History and tracking of recorded body weights</p>
        </div>
        <button
          type="button"
          className={styles.addBtn}
          onClick={handleOpenModal}
        >
          + Log weight
        </button>
      </div>

      {weights.length > 0 && <WeightChart weights={weights} />}

      {isLoading ? (
        <p className={styles.loadingText}>Loading weights...</p>
      ) : weights.length === 0 ? (
        <div className={styles.emptyState}>
          <p>No weights logged yet.</p>
          <button
            type="button"
            className={styles.addBtn}
            onClick={handleOpenModal}
          >
            Log your first weight
          </button>
        </div>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Date</th>
                <th>Time</th>
                <th>Weight</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {weights.map((w) => (
                <tr key={w.id}>
                  <td>{w.day}</td>
                  <td>{formatTime(w.created_at)}</td>
                  <td className={styles.weightCell}>{w.weight_kg} kg</td>
                  <td style={{ textAlign: 'right' }}>
                    <button
                      type="button"
                      className={styles.deleteBtn}
                      onClick={() => deleteWeightMutation.mutate(w.id)}
                      disabled={deleteWeightMutation.isPending}
                      title="Delete record"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Weight Logging Modal */}
      {isModalOpen && (
        <div
          className={styles.modalOverlay}
          onClick={(e) => {
            if (e.target === e.currentTarget) handleCloseModal()
          }}
        >
          <div className={styles.modalContent} role="dialog" aria-modal="true">
            <div className={styles.modalHeader}>
              <h3 className={styles.modalTitle}>Log Weight</h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={handleCloseModal}
                aria-label="Close"
              >
                ✕
              </button>
            </div>
            <p className={styles.modalSubtitle}>
              Record a new body weight measurement
            </p>

            <form onSubmit={handleSubmit} className={styles.modalForm}>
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

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={handleCloseModal}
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
      )}
    </div>
  )
}

