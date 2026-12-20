/**
 * Lightweight image history store.
 *
 * Stores only metadata (URL + params) in localStorage; image bytes are never cached.
 * HuggingFace Space files are typically ephemeral, so we enforce a 24h TTL and
 * clean up expired entries automatically.
 */

import type { ProviderType } from '@/lib/constants'

export const HISTORY_STORAGE_KEY = 'zenith_image_history'
export const HISTORY_TTL_MS = 24 * 60 * 60 * 1000
const MAX_ITEMS = 200

export interface ImageHistoryItem {
  id: string
  url: string

  prompt: string
  negativePrompt?: string

  providerId: ProviderType
  providerName: string

  modelId: string
  modelName: string

  width: number
  height: number
  steps: number
  seed: number

  duration?: string

  timestamp: number
  expiresAt: number
  source?: 'home' | 'flow'
}

function safeParseArray(value: string | null): ImageHistoryItem[] {
  if (!value) return []
  try {
    const parsed = JSON.parse(value) as unknown
    if (!Array.isArray(parsed)) return []
    // Basic shape check; tolerate extra keys for forward/backward compatibility.
    return parsed.filter((x) => !!x && typeof x === 'object') as ImageHistoryItem[]
  } catch {
    return []
  }
}

function writeHistory(items: ImageHistoryItem[]) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items))
  } catch {
    // Quota exceeded: prune older entries until it fits
    let trimmed = [...items]
    while (trimmed.length > 2) {
      trimmed = trimmed.slice(0, Math.floor(trimmed.length / 2))
      try {
        localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(trimmed))
        return
      } catch {
        // continue trimming
      }
    }
    // If large data URLs still exceed quota, strip data URLs from older history
    try {
      const lightweight = trimmed.map((it) => ({
        ...it,
        url: it.url.startsWith('data:') ? '' : it.url,
      }))
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(lightweight))
    } catch {
      // Ignore final failure to avoid throwing
    }
  }
}

export function pruneHistoryStorage(): void {
  try {
    const items = getHistory()
    if (items.length > 5) {
      writeHistory(items.slice(0, 5))
    }
  } catch {
    // Ignore
  }
}

function generateId(): string {
  // crypto.randomUUID is available in modern browsers; fall back for older runtimes.
  if (typeof crypto !== 'undefined' && 'randomUUID' in crypto) {
    return (crypto as Crypto).randomUUID()
  }
  return `hist_${Date.now()}_${Math.random().toString(16).slice(2)}`
}

export function getHistory(): ImageHistoryItem[] {
  const items = safeParseArray(localStorage.getItem(HISTORY_STORAGE_KEY))
  const now = Date.now()
  const valid = items.filter((i) => typeof i.expiresAt !== 'number' || i.expiresAt > now)
  if (valid.length !== items.length) writeHistory(valid)
  return valid
}

export function getAllHistoryIncludingExpired(): ImageHistoryItem[] {
  return safeParseArray(localStorage.getItem(HISTORY_STORAGE_KEY))
}

export function saveToHistory(
  item: Omit<ImageHistoryItem, 'id' | 'timestamp' | 'expiresAt'>
): string {
  const now = Date.now()
  const entry: ImageHistoryItem = {
    ...item,
    id: generateId(),
    timestamp: now,
    expiresAt: now + HISTORY_TTL_MS,
  }

  const prev = getHistory()
  const next = [entry, ...prev].slice(0, MAX_ITEMS)
  writeHistory(next)
  return entry.id
}

export function getHistoryById(id: string): ImageHistoryItem | null {
  const items = getAllHistoryIncludingExpired()
  return items.find((i) => i.id === id) || null
}

export function deleteHistoryItem(id: string): void {
  const items = getAllHistoryIncludingExpired().filter((i) => i.id !== id)
  writeHistory(items)
}

export function clearExpiredHistory(): number {
  const items = getAllHistoryIncludingExpired()
  const now = Date.now()
  const valid = items.filter((i) => typeof i.expiresAt !== 'number' || i.expiresAt > now)
  writeHistory(valid)
  return items.length - valid.length
}

export function clearAllHistory(): void {
  try {
    localStorage.removeItem(HISTORY_STORAGE_KEY)
  } catch {
    // ignore
  }
}

export function getHistoryStats(): { total: number; expired: number; valid: number } {
  const items = getAllHistoryIncludingExpired()
  const now = Date.now()
  const valid = items.filter((i) => typeof i.expiresAt !== 'number' || i.expiresAt > now)
  return { total: items.length, valid: valid.length, expired: items.length - valid.length }
}
