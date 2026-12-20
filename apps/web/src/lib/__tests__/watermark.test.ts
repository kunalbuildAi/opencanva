/**
 * @vitest-environment jsdom
 */

import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  applyPixzaWatermark,
  isWatermarkEnabled,
  setWatermarkEnabled,
  WATERMARK_STORAGE_KEY,
} from '../watermark'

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

describe('watermark', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  it('defaults to true when nothing is stored', () => {
    expect(isWatermarkEnabled()).toBe(true)
  })

  it('updates state and persists when setWatermarkEnabled is called', () => {
    setWatermarkEnabled(false)
    expect(isWatermarkEnabled()).toBe(false)
    expect(localStorage.getItem(WATERMARK_STORAGE_KEY)).toBe('false')

    setWatermarkEnabled(true)
    expect(isWatermarkEnabled()).toBe(true)
    expect(localStorage.getItem(WATERMARK_STORAGE_KEY)).toBe('true')
  })

  it('safely applies watermark to mock canvas 2D context', () => {
    const mockCtx = {
      save: vi.fn(),
      restore: vi.fn(),
      font: '',
      measureText: vi.fn(() => ({ width: 80 })),
      fillStyle: '',
      strokeStyle: '',
      lineWidth: 0,
      lineCap: '',
      shadowColor: '',
      shadowBlur: 0,
      shadowOffsetX: 0,
      shadowOffsetY: 0,
      beginPath: vi.fn(),
      closePath: vi.fn(),
      fill: vi.fn(),
      stroke: vi.fn(),
      moveTo: vi.fn(),
      lineTo: vi.fn(),
      arc: vi.fn(),
      roundRect: vi.fn(),
      fillText: vi.fn(),
      textBaseline: '',
    } as unknown as CanvasRenderingContext2D

    expect(() => applyPixzaWatermark(mockCtx, 1024, 1024)).not.toThrow()
    expect(mockCtx.save).toHaveBeenCalled()
    expect(mockCtx.restore).toHaveBeenCalled()
    expect(mockCtx.fillText).toHaveBeenCalledWith('OPENCANVA AI', expect.any(Number), expect.any(Number))
  })
})
