import { useState } from 'react'
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { api } from '../api'
import { useAuth } from '../store/authStore'
import type { Food } from '../types'
import styles from './FoodsPage.module.css'

export function FoodsPage() {
  const queryClient = useQueryClient()
  const { user } = useAuth()
  const [description, setDescription] = useState('')
  const [calories, setCalories] = useState('')
  const [protein, setProtein] = useState('')
  const [carbs, setCarbs] = useState('')
  const [fats, setFats] = useState('')
  const [fiber, setFiber] = useState('')
  const [editingFoodId, setEditingFoodId] = useState<number | null>(null)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const { data: foods, isLoading } = useQuery<Food[]>({
    queryKey: ['foods', user?.id, search],
    queryFn: async () => {
      const res = await api.get<Food[]>('/foods', {
        params: search.trim() ? { search: search.trim() } : {},
      })
      return res.data
    },
    enabled: !!user,
  })

  const closeModal = () => {
    setIsModalOpen(false)
    setEditingFoodId(null)
    setDescription('')
    setCalories('')
    setProtein('')
    setCarbs('')
    setFats('')
    setFiber('')
    setErrorMessage(null)
  }

  const openAddModal = () => {
    closeModal()
    setIsModalOpen(true)
  }

  const openEditModal = (food: Food) => {
    setEditingFoodId(food.id)
    setDescription(food.description)
    setCalories(String(food.calories_100g))
    setProtein(String(food.protein_100g))
    setCarbs(String(food.carbs_100g))
    setFats(String(food.fats_100g))
    setFiber(String(food.fiber_100g))
    setErrorMessage(null)
    setIsModalOpen(true)
  }

  const saveFoodMutation = useMutation({
    mutationFn: async (foodPayload: {
      description: string;
      calories_100g: number;
      protein_100g: number;
      carbs_100g: number;
      fats_100g: number;
      fiber_100g: number;
    }) => {
      if (editingFoodId) {
        const res = await api.put<Food>(`/foods/${editingFoodId}`, foodPayload)
        return res.data
      } else {
        const res = await api.post<Food>('/foods', foodPayload)
        return res.data
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['foods', user?.id] })
      queryClient.invalidateQueries({ queryKey: ['foodSearch'] })
      queryClient.invalidateQueries({ queryKey: ['dayLog'] })
      closeModal()
    },
    onError: (err: any) => {
      setErrorMessage(
        err.response?.data?.detail || err.message || 'Failed to save food'
      )
    },
  })

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!description || !calories) return

    if (description.includes(',')) {
      setErrorMessage(
        'Food description cannot contain commas because commas are used to separate food entries.'
      )
      return
    }

    saveFoodMutation.mutate({
      description,
      calories_100g: parseFloat(calories) || 0,
      protein_100g: parseFloat(protein) || 0,
      carbs_100g: parseFloat(carbs) || 0,
      fats_100g: parseFloat(fats) || 0,
      fiber_100g: parseFloat(fiber) || 0,
    })
  }

  const filteredFoods = foods || []

  if (!user) {
    return (
      <div className={styles.notice}>
        <h2>Sign in required</h2>
        <p>Please sign in to view and manage food definitions.</p>
      </div>
    )
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h2 className={styles.title}>Food Database</h2>
          <p className={styles.subtitle}>Nutritional values per 100g serving</p>
        </div>
        <button
          type="button"
          className={styles.addBtn}
          onClick={openAddModal}
        >
          + Add Custom Food
        </button>
      </div>

      <div className={styles.searchBar}>
        <input
          type="text"
          placeholder="Search foods..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={styles.searchInput}
        />
      </div>

      {isLoading ? (
        <p className={styles.loadingText}>Loading foods...</p>
      ) : (
        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th>Description</th>
                <th>Calories</th>
                <th>Protein</th>
                <th>Carbs</th>
                <th>Fats</th>
                <th>Fiber</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredFoods.length === 0 ? (
                <tr>
                  <td colSpan={7} className={styles.emptyCell}>
                    No foods found.
                  </td>
                </tr>
              ) : (
                filteredFoods.map((f) => {
                  const isUserCustom = f.user_id !== null && f.user_id === user?.id

                  return (
                    <tr
                      key={f.id}
                      className={isUserCustom ? styles.customRow : styles.defaultRow}
                    >
                      <td className={styles.foodName}>
                        <span className={styles.foodNameText}>{f.description}</span>
                        {isUserCustom && (
                          <span className={styles.customPill}>custom</span>
                        )}
                      </td>
                      <td className={styles.boldCell}>{f.calories_100g} kcal</td>
                      <td>{f.protein_100g}g</td>
                      <td>{f.carbs_100g}g</td>
                      <td>{f.fats_100g}g</td>
                      <td>{f.fiber_100g}g</td>
                      <td>
                        <button
                          type="button"
                          className={styles.editBtn}
                          onClick={() => openEditModal(f)}
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal Dialog for Add/Update Food */}
      {isModalOpen && (
        <div className={styles.modalOverlay} onClick={closeModal}>
          <div
            className={styles.modalContent}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <div className={styles.modalHeader}>
              <h3 id="modal-title" className={styles.modalTitle}>
                {editingFoodId ? 'Update Food' : 'Add New Food'}
              </h3>
              <button
                type="button"
                className={styles.closeBtn}
                onClick={closeModal}
                aria-label="Close dialog"
              >
                ✕
              </button>
            </div>

            <p className={styles.modalSubtitle}>Nutrient values per 100g serving</p>

            {errorMessage && (
              <div className={styles.errorAlert}>{errorMessage}</div>
            )}

            <form onSubmit={handleSubmit} className={styles.modalForm}>
              <div className={styles.formGrid}>
                <div className={`${styles.fieldGroup} ${styles.fullWidth}`}>
                  <label htmlFor="description">Description / Food Name</label>
                  <input
                    id="description"
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="e.g. Oatmeal"
                    required
                    autoFocus
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="calories">Calories (kcal)</label>
                  <input
                    id="calories"
                    type="number"
                    step="0.1"
                    value={calories}
                    onChange={(e) => setCalories(e.target.value)}
                    placeholder="389"
                    required
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="protein">Protein (g)</label>
                  <input
                    id="protein"
                    type="number"
                    step="0.1"
                    value={protein}
                    onChange={(e) => setProtein(e.target.value)}
                    placeholder="16.9"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="carbs">Carbs (g)</label>
                  <input
                    id="carbs"
                    type="number"
                    step="0.1"
                    value={carbs}
                    onChange={(e) => setCarbs(e.target.value)}
                    placeholder="66.3"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="fats">Fats (g)</label>
                  <input
                    id="fats"
                    type="number"
                    step="0.1"
                    value={fats}
                    onChange={(e) => setFats(e.target.value)}
                    placeholder="6.9"
                  />
                </div>
                <div className={styles.fieldGroup}>
                  <label htmlFor="fiber">Fiber (g)</label>
                  <input
                    id="fiber"
                    type="number"
                    step="0.1"
                    value={fiber}
                    onChange={(e) => setFiber(e.target.value)}
                    placeholder="10.6"
                  />
                </div>
              </div>

              <div className={styles.modalFooter}>
                <button
                  type="button"
                  className={styles.cancelBtn}
                  onClick={closeModal}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className={styles.submitBtn}
                  disabled={saveFoodMutation.isPending}
                >
                  {saveFoodMutation.isPending
                    ? 'Saving...'
                    : editingFoodId
                    ? 'Update Food'
                    : 'Save Food'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
