import { parseIngredient } from 'parse-ingredient'
import type { ParsedItemInput } from '../types'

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
          parsedItems.push({
            description: rawDesc,
            food_id: null,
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

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/**
 * Replaces the food description of the ingredient at targetIndex in fullText
 * with replacementFoodName, without modifying any other food in the text.
 */
export function replaceFoodDescriptionInText(
  fullText: string,
  targetIndex: number,
  replacementFoodName: string,
  oldDesc?: string | null
): string {
  // Find all non-empty segments delimited by commas or newlines
  const matches = [...fullText.matchAll(/[^,\n]+/g)].filter(
    (m) => m[0].trim().length > 0
  )

  if (targetIndex < 0 || targetIndex >= matches.length) {
    return fullText
  }

  const match = matches[targetIndex]
  const segStart = match.index
  const segEnd = segStart + match[0].length
  let segText = match[0]

  let replaced = false

  // 1. Try matching oldDesc if provided within this specific segment
  if (oldDesc && oldDesc.trim()) {
    const cleanOld = oldDesc.trim()
    const regex = new RegExp('\\b' + escapeRegex(cleanOld) + '\\b', 'i')
    if (regex.test(segText)) {
      segText = segText.replace(regex, replacementFoodName)
      replaced = true
    }
  }

  // 2. If not replaced, use parseIngredient to find the food description in this segment
  if (!replaced) {
    try {
      const parsed = parseIngredient(segText.trim())
      if (parsed && parsed.length > 0 && parsed[0].description) {
        const desc = parsed[0].description.replace(/^of\s+/i, '').trim()
        if (desc) {
          const regex = new RegExp('\\b' + escapeRegex(desc) + '\\b', 'i')
          if (regex.test(segText)) {
            segText = segText.replace(regex, replacementFoodName)
            replaced = true
          }
        }
      }
    } catch {
      // fallback
    }
  }

  // 3. Fallback: replace within the segment
  if (!replaced) {
    const trimmed = segText.trim()
    segText = segText.replace(trimmed, replacementFoodName)
  }

  return fullText.slice(0, segStart) + segText + fullText.slice(segEnd)
}

