import { parseIngredient } from 'parse-ingredient'

export interface ActiveWordSegment {
  word: string;
  startIndex: number;
  endIndex: number;
  segmentText: string;
  foodDescriptionCandidate: string;
}

/**
 * Extracts the ingredient phrase surrounding the cursor in the textbox.
 * e.g., in "100g potatoes, 130 grams of pasta", if cursor is on "potatoes",
 * this finds "100g potatoes", extracts "potatoes", and calculates character indices.
 */
export function getActiveFoodUnderCursor(
  fullText: string,
  cursorPosition: number
): ActiveWordSegment | null {
  if (!fullText || cursorPosition < 0 || cursorPosition > fullText.length) {
    return null
  }

  // 1. Locate the segment delimited by commas or newlines
  let segStart = 0
  for (let i = cursorPosition - 1; i >= 0; i--) {
    if (fullText[i] === ',' || fullText[i] === '\n') {
      segStart = i + 1
      break
    }
  }

  let segEnd = fullText.length
  for (let i = cursorPosition; i < fullText.length; i++) {
    if (fullText[i] === ',' || fullText[i] === '\n') {
      segEnd = i
      break
    }
  }

  const segmentText = fullText.slice(segStart, segEnd)
  const trimmed = segmentText.trim()
  if (!trimmed) {
    return null
  }

  // Find food description within this segment using parse-ingredient
  let candidate = ''
  try {
    const parsed = parseIngredient(trimmed)
    if (parsed && parsed.length > 0 && parsed[0].description) {
      const desc = parsed[0].description.replace(/^of\s+/i, '').trim()
      if (desc && desc !== 'g' && desc !== 'grams' && desc !== 'gram') {
        candidate = desc
      }
    }
  } catch {
    // fallback if parse fails
  }

  // If parse-ingredient couldn't isolate a description, strip common amounts/units
  if (!candidate) {
    candidate = trimmed
      .replace(/^\d+[\s]*(g|grams?|kg|oz|lbs?|ml|l)?(\s+of)?\s*/i, '')
      .replace(/\s+\d+[\s]*(g|grams?|kg|oz|lbs?|ml|l)?$/i, '')
      .trim()
  }

  if (!candidate || candidate.length < 2) {
    return null
  }

  // Locate the start/end index of candidate within fullText
  const offsetInSegment = segmentText.indexOf(candidate)
  const startIndex = offsetInSegment >= 0 ? segStart + offsetInSegment : segStart
  const endIndex = startIndex + candidate.length

  return {
    word: candidate,
    startIndex,
    endIndex,
    segmentText: trimmed,
    foodDescriptionCandidate: candidate,
  }
}

export interface FoodTextSegment {
  index: number;
  foodDescription: string;
  startIndex: number;
  endIndex: number;
}

/**
 * Parses all ingredient segments in fullText and locates the exact character
 * boundaries of each candidate food description within fullText.
 */
export function getAllFoodSegments(fullText: string): FoodTextSegment[] {
  if (!fullText) return []
  const matches = [...fullText.matchAll(/[^,\n]+/g)]
  const segments: FoodTextSegment[] = []

  for (let idx = 0; idx < matches.length; idx++) {
    const m = matches[idx]
    const segStart = m.index ?? 0
    const segmentText = m[0]
    const trimmed = segmentText.trim()
    if (!trimmed) continue

    let candidate = ''
    try {
      const parsed = parseIngredient(trimmed)
      if (parsed && parsed.length > 0 && parsed[0].description) {
        const desc = parsed[0].description.replace(/^of\s+/i, '').trim()
        if (desc && desc !== 'g' && desc !== 'grams' && desc !== 'gram') {
          candidate = desc
        }
      }
    } catch {
      // fallback
    }

    if (!candidate) {
      candidate = trimmed
        .replace(/^\d+[\s]*(g|grams?|kg|oz|lbs?|ml|l)?(\s+of)?\s*/i, '')
        .replace(/\s+\d+[\s]*(g|grams?|kg|oz|lbs?|ml|l)?$/i, '')
        .trim()
    }

    if (!candidate || candidate.length < 2) continue

    const offsetInSeg = segmentText.indexOf(candidate)
    const startIndex = offsetInSeg >= 0 ? segStart + offsetInSeg : segStart
    const endIndex = startIndex + candidate.length

    segments.push({
      index: idx,
      foodDescription: candidate,
      startIndex,
      endIndex,
    })
  }

  return segments
}

