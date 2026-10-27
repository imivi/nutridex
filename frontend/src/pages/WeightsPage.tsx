import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../store/authStore'
import type { WeightRecord } from '../types'
import { WeightChart } from '../components/WeightChart'
import { LogWeightModal } from '../components/LogWeightModal'
import styles from './WeightsPage.module.css'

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

  // Query all weights for the logged in user
  const { data: weights = [], isLoading } = useQuery<WeightRecord[]>({
    queryKey: ['weights', user?.id],
    queryFn: async () => {
      const res = await api.get<WeightRecord[]>('/weights')
      return res.data
    },
    enabled: !!user,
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
        </div>
        <button
          type="button"
          className={styles.addBtn}
          onClick={() => setIsModalOpen(true)}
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
            onClick={() => setIsModalOpen(true)}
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
      <LogWeightModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        showDatePicker={true}
      />
    </div>
  )
}

