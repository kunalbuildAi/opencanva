import type { ProviderType } from './constants'

export const DAILY_CREDIT_LIMIT = 100
export const CREDITS_STORAGE_KEY = 'pixza-daily-credits'
const CREDITS_EVENT = 'pixza-credits-changed'

export interface CreditState {
  /** UTC date string (YYYY-MM-DD) */
  date: string
  /** Remaining free credits for today */
  remaining: number
  /** Total daily allowance */
  total: number
  /** How many credits used today */
  usedToday: number
}

/**
 * Returns current UTC date string YYYY-MM-DD
 */
export function getUTCDateString(): string {
  const now = new Date()
  return now.toISOString().split('T')[0]
}

/**
 * Reads credit state from localStorage or initializes a fresh 100-credit bucket
 */
export function getCredits(): CreditState {
  const today = getUTCDateString()
  try {
    const raw = localStorage.getItem(CREDITS_STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<CreditState>
      // Automatically reset if day has turned over
      if (parsed.date === today && typeof parsed.remaining === 'number') {
        const remaining = Math.max(0, Math.min(DAILY_CREDIT_LIMIT, parsed.remaining))
        return {
          date: today,
          remaining,
          total: DAILY_CREDIT_LIMIT,
          usedToday: DAILY_CREDIT_LIMIT - remaining,
        }
      }
    }
  } catch {
    // Ignore JSON errors and return default
  }

  const fresh: CreditState = {
    date: today,
    remaining: DAILY_CREDIT_LIMIT,
    total: DAILY_CREDIT_LIMIT,
    usedToday: 0,
  }
  saveCredits(fresh)
  return fresh
}

/**
 * Save credit state to localStorage and broadcast change event
 */
function saveCredits(state: CreditState): void {
  try {
    localStorage.setItem(CREDITS_STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Ignore quota errors
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CREDITS_EVENT, { detail: state }))
  }
}

/**
 * Attempt to consume credit(s). Returns success: false if insufficient credits.
 */
export function consumeCredit(amount = 1): { success: boolean; remaining: number; state: CreditState } {
  const current = getCredits()
  if (current.remaining < amount) {
    return { success: false, remaining: current.remaining, state: current }
  }

  const updated: CreditState = {
    ...current,
    remaining: current.remaining - amount,
    usedToday: current.usedToday + amount,
  }
  saveCredits(updated)
  return { success: true, remaining: updated.remaining, state: updated }
}

/**
 * Resets credits back to maximum 100 for today (manual or test)
 */
export function resetCredits(): CreditState {
  const fresh: CreditState = {
    date: getUTCDateString(),
    remaining: DAILY_CREDIT_LIMIT,
    total: DAILY_CREDIT_LIMIT,
    usedToday: 0,
  }
  saveCredits(fresh)
  return fresh
}

/**
 * Determines whether the user is in BYOK (Bring Your Own Key) mode for the selected provider.
 * When BYOK is active, generation consumes 0 credits (unlimited).
 */
export function isByokActive(provider: ProviderType, token?: string): boolean {
  if (provider === 'openai-oauth') {
    // OpenAI OAuth uses personal ChatGPT account
    return true
  }
  if (token && token.trim().length > 0) {
    return true
  }
  return false
}

/**
 * Subscribe to credit changes across components
 */
export function subscribeCredits(listener: (state: CreditState) => void): () => void {
  if (typeof window === 'undefined') return () => {}

  const handler = (e: Event) => {
    const custom = e as CustomEvent<CreditState>
    if (custom.detail) {
      listener(custom.detail)
    } else {
      listener(getCredits())
    }
  }

  window.addEventListener(CREDITS_EVENT, handler)
  window.addEventListener('storage', handler)

  return () => {
    window.removeEventListener(CREDITS_EVENT, handler)
    window.removeEventListener('storage', handler)
  }
}
