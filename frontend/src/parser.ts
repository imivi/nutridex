import { parseIngredient } from 'parse-ingredient'
import type { ParsedItemInput } from './types'
import { findFuzzyFoodMatch } from './fuzzy'

export function parseNaturalFoodText(text: string): ParsedItemInput[] {
  if (!text || !text.trim()) {
    return []
  }

  // Split input by newlines or commas
  const segments = text
    .split(/[\n,]+/)
    .map((s) => s.trim())
    .filter(Boolean)

  const parsedItems: ParsedItemInput[] = []

  for (const segment of segments) {
    try {
      const results = parseIngredient(segment)
      if (results && results.length > 0) {
        const item = results[0]
        let grams = item.quantity || 0

        // Convert units to grams if not already in grams
        const unit = item.unitOfMeasureID?.toLowerCase() || item.unitOfMeasure?.toLowerCase() || ''
        if (unit === 'kilogram' || unit === 'kg') {
          grams = grams * 1000
        } else if (unit === 'milligram' || unit === 'mg') {
          grams = grams / 1000
        } else if (unit === 'ounce' || unit === 'oz') {
          grams = grams * 28.3495
        } else if (unit === 'pound' || unit === 'lb') {
          grams = grams * 453.592
        }

        const rawDesc = (item.description || '').replace(/^of\s+/i, '').trim()

        if (rawDesc && grams > 0) {
          // Perform client-side fuzzy match against local food catalog
          const matchedFood = findFuzzyFoodMatch(rawDesc)

          parsedItems.push({
            description: rawDesc,
            food_id: matchedFood ? matchedFood.id : null,
            grams: Math.round(grams * 10) / 10,
          })
        }
      }
    } catch (e) {
      console.warn('Failed parsing segment:', segment, e)
    }
  }

  return parsedItems
}

