import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../store/authStore'
import type { TargetRecord } from '../types'
import styles from './SettingsPage.module.css'

interface TargetFormProps {
  target: TargetRecord | undefined
  userId: number
}

function TargetForm({ target, userId }: TargetFormProps) {
  const queryClient = useQueryClient()
  const [calories, setCalories] = useState(
    target?.calories != null ? String(target.calories) : ''
  )
  const [carbs, setCarbs] = useState(
    target?.carbs != null ? String(target.carbs) : ''
  )
  const [protein, setProtein] = useState(
    target?.protein != null ? String(target.protein) : ''
  )
  const [fats, setFats] = useState(
    target?.fats != null ? String(target.fats) : ''
  )
  const [fiber, setFiber] = useState(
    target?.fiber != null ? String(target.fiber) : ''
  )
  const [showSuccess, setShowSuccess] = useState(false)

  const saveTargetMutation = useMutation({
    mutationFn: async (payload: {
      calories: number | null
      carbs: number | null
      protein: number | null
      fats: number | null
      fiber: number | null
    }) => {
      const res = await api.put<TargetRecord>('/targets', payload)
      return res.data
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['targets', userId] })
      setShowSuccess(true)
      setTimeout(() => setShowSuccess(false), 3000)
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    saveTargetMutation.mutate({
      calories: calories ? parseFloat(calories) : null,
      carbs: carbs ? parseFloat(carbs) : null,
      protein: protein ? parseFloat(protein) : null,
      fats: fats ? parseFloat(fats) : null,
      fiber: fiber ? parseFloat(fiber) : null,
    })
  }

  return (
    <form onSubmit={handleSubmit}>
      <div className={styles.formGrid}>
        <div className={`${styles.fieldGroup} ${styles.fullWidth}`}>
          <label htmlFor="settingsCalories">Target Calories (kcal/day)</label>
          <input
            id="settingsCalories"
            type="number"
            step="1"
            min="0"
            placeholder="e.g. 2100"
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="settingsCarbs">Target Carbs (g/day)</label>
          <input
            id="settingsCarbs"
            type="number"
            step="1"
            min="0"
            placeholder="e.g. 220"
            value={carbs}
            onChange={(e) => setCarbs(e.target.value)}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="settingsProtein">Target Protein (g/day)</label>
          <input
            id="settingsProtein"
            type="number"
            step="1"
            min="0"
            placeholder="e.g. 160"
            value={protein}
            onChange={(e) => setProtein(e.target.value)}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="settingsFats">Target Fats (g/day)</label>
          <input
            id="settingsFats"
            type="number"
            step="1"
            min="0"
            placeholder="e.g. 65"
            value={fats}
            onChange={(e) => setFats(e.target.value)}
          />
        </div>

        <div className={styles.fieldGroup}>
          <label htmlFor="settingsFiber">Target Fiber (g/day)</label>
          <input
            id="settingsFiber"
            type="number"
            step="1"
            min="0"
            placeholder="e.g. 32"
            value={fiber}
            onChange={(e) => setFiber(e.target.value)}
          />
        </div>
      </div>

      <div className={styles.actions}>
        <button
          type="submit"
          className={styles.saveBtn}
          disabled={saveTargetMutation.isPending}
        >
          {saveTargetMutation.isPending ? 'Saving...' : 'Save Targets'}
        </button>

        {showSuccess && (
          <span className={styles.successMsg}>
            ✓ Targets saved successfully!
          </span>
        )}
      </div>
    </form>
  )
}

export function SettingsPage() {
  const { user } = useAuth()

  // Fetch current user targets
  const { data: target, isLoading } = useQuery<TargetRecord>({
    queryKey: ['targets', user?.id],
    queryFn: async () => {
      const res = await api.get<TargetRecord>('/targets')
      return res.data
    },
    enabled: !!user,
  })

  if (!user) {
    return (
      <div className={styles.notice}>
        <h2>Sign in required</h2>
        <p>Please sign in to access your settings and adjust daily targets.</p>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Settings</h2>
        <p className={styles.subtitle}>
          Configure your daily nutritional targets and preferences
        </p>
      </div>

      {/* Daily Nutrition Targets Card */}
      <section className={styles.card}>
        <div>
          <h3 className={styles.cardTitle}>Daily Nutrition Targets</h3>
          <p className={styles.cardDesc}>
            Set your daily goals for calories and macronutrients. These targets appear
            in your food diary summary with real-time progress bars.
          </p>
        </div>

        {isLoading ? (
          <p className={styles.cardDesc}>Loading your targets...</p>
        ) : (
          <TargetForm key={target ? 'loaded' : 'empty'} target={target} userId={user.id} />
        )}
      </section>

      {/* Account Info Card */}
      <section className={styles.card}>
        <div>
          <h3 className={styles.cardTitle}>Account</h3>
          <p className={styles.cardDesc}>
            Current signed-in user credentials and privileges
          </p>
        </div>

        <div className={styles.accountInfo}>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>Username</span>
            <span className={styles.infoValue}>{user.username}</span>
          </div>
          <div className={styles.infoRow}>
            <span className={styles.infoLabel}>Role</span>
            <span className={styles.infoValue}>
              {user.is_admin ? 'Administrator' : 'Standard User'}
            </span>
          </div>
        </div>
      </section>
    </div>
  )
}

