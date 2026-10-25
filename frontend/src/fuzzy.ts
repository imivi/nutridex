import Fuse from 'fuse.js'
import type { Food } from './types'

let fuseInstance: Fuse<Food> | null = null
let currentFoods: Food[] = []

export function setFuzzyFoodCatalog(foods: Food[]) {
  currentFoods = foods
  fuseInstance = new Fuse(foods, {
    keys: ['description'],
    threshold: 0.4, // Match score cutoff (lower = stricter, 0.4 handles typos/plurals well)
    ignoreLocation: true,
    minMatchCharLength: 2,
  })
}

export function findFuzzyFoodMatch(query: string): Food | null {
  if (!query || !query.trim() || !fuseInstance) {
    return null
  }

  const clean = query.trim().toLowerCase()
  // Exact match first
  const exact = currentFoods.find((f) => f.description.toLowerCase() === clean)
  if (exact) {
    return exact
  }

  const results = fuseInstance.search(clean)
  if (results.length > 0 && results[0].item) {
    return results[0].item
  }

  return null
}

export function getFuzzyFoodSuggestions(query: string, limit = 5): Food[] {
  if (!query || !query.trim() || !fuseInstance) {
    return []
  }

  const clean = query.trim().toLowerCase()
  const results = fuseInstance.search(clean)
  const items = results.slice(0, limit).map((r) => r.item)

  // If exact match isn't top, prioritize it
  const exact = currentFoods.find((f) => f.description.toLowerCase() === clean)
  if (exact && !items.some((i) => i.id === exact.id)) {
    return [exact, ...items.slice(0, limit - 1)]
  }

  return items
}

