/**
 * @vitest-environment jsdom
 */

import { beforeEach, describe, expect, it } from 'vitest'
import {
  consumeCredit,
  CREDITS_STORAGE_KEY,
  DAILY_CREDIT_LIMIT,
  getCredits,
  getUTCDateString,
  isByokActive,
  resetCredits,
} from '../creditStore'

if (typeof localStorage === 'undefined' || typeof localStorage.clear !== 'function') {
  let store: Record<string, string> = {}
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (key: string) => store[key] ?? null,
      setItem: (key: string, val: string) => {
        store[key] = String(val)
      },
      removeItem: (key: string) => {
        delete store[key]
      },
      clear: () => {
        store = {}
      },
      key: (i: number) => Object.keys(store)[i] ?? null,
      get length() {
        return Object.keys(store).length
      },
    },
    writable: true,
  })
}

describe('creditStore', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('initializes with DAILY_CREDIT_LIMIT (100) credits on first call', () => {
    const credits = getCredits()
    expect(credits.total).toBe(DAILY_CREDIT_LIMIT)
    expect(credits.remaining).toBe(100)
    expect(credits.usedToday).toBe(0)
    expect(credits.date).toBe(getUTCDateString())
  })

  it('consumes credits correctly', () => {
    const res = consumeCredit(1)
    expect(res.success).toBe(true)
    expect(res.remaining).toBe(99)
    expect(res.state.usedToday).toBe(1)

    const updated = getCredits()
    expect(updated.remaining).toBe(99)
    expect(updated.usedToday).toBe(1)
  })

  it('blocks consumption when credits are depleted', () => {
    // Manually set to 0 remaining
    localStorage.setItem(
      CREDITS_STORAGE_KEY,
      JSON.stringify({
        date: getUTCDateString(),
        remaining: 0,
        total: 100,
        usedToday: 100,
      })
    )

    const credits = getCredits()
    expect(credits.remaining).toBe(0)

    const res = consumeCredit(1)
    expect(res.success).toBe(false)
    expect(res.remaining).toBe(0)
  })

  it('automatically resets credits on a new UTC day', () => {
    // Set yesterday's date
    localStorage.setItem(
      CREDITS_STORAGE_KEY,
      JSON.stringify({
        date: '2020-01-01',
        remaining: 5,
        total: 100,
        usedToday: 95,
      })
    )

    const fresh = getCredits()
    expect(fresh.remaining).toBe(100)
    expect(fresh.usedToday).toBe(0)
    expect(fresh.date).toBe(getUTCDateString())
  })

  it('resets credits to 100 on resetCredits()', () => {
    consumeCredit(25)
    expect(getCredits().remaining).toBe(75)

    const reset = resetCredits()
    expect(reset.remaining).toBe(100)
    expect(reset.usedToday).toBe(0)
  })

  it('accurately identifies BYOK (Bring Your Own Key) status', () => {
    // Huggingface with no token is not BYOK
    expect(isByokActive('huggingface', '')).toBe(false)
    expect(isByokActive('huggingface', '   ')).toBe(false)
    expect(isByokActive('huggingface', undefined)).toBe(false)

    // Huggingface with custom token is BYOK
    expect(isByokActive('huggingface', 'hf_myPersonalToken123')).toBe(true)

    // Cloudflare with custom token is BYOK
    expect(isByokActive('cloudflare', 'cf_api_token_abc')).toBe(true)

    // openai-oauth is always BYOK (uses personal ChatGPT account)
    expect(isByokActive('openai-oauth', '')).toBe(true)
  })
})
