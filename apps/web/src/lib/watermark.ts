/**
 * Pixza Watermark Engine
 *
 * Handles client-side watermarking for canvas display, image exports, and download operations.
 */

export const WATERMARK_STORAGE_KEY = 'pixza-watermark-enabled'
const WATERMARK_EVENT = 'pixza-watermark-changed'

/**
 * Check if the Pixza watermark is enabled (defaults to true)
 */
export function isWatermarkEnabled(): boolean {
  if (typeof localStorage === 'undefined') return true
  const saved = localStorage.getItem(WATERMARK_STORAGE_KEY)
  return saved === null ? true : saved === 'true'
}

/**
 * Toggle or set Pixza watermark state
 */
export function setWatermarkEnabled(enabled: boolean): void {
  if (typeof localStorage !== 'undefined') {
    localStorage.setItem(WATERMARK_STORAGE_KEY, String(enabled))
  }
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(WATERMARK_EVENT, { detail: enabled }))
  }
}

/**
 * Subscribe to watermark toggle events
 */
export function subscribeWatermark(listener: (enabled: boolean) => void): () => void {
  if (typeof window === 'undefined') return () => {}

  const handler = (e: Event) => {
    const custom = e as CustomEvent<boolean>
    listener(typeof custom.detail === 'boolean' ? custom.detail : isWatermarkEnabled())
  }

  window.addEventListener(WATERMARK_EVENT, handler)
  window.addEventListener('storage', handler)

  return () => {
    window.removeEventListener(WATERMARK_EVENT, handler)
    window.removeEventListener('storage', handler)
  }
}

/**
 * Stamps a high-resolution, aesthetically styled Pixza AI badge onto a 2D canvas context.
 * Adapts proportionally to image width/height (from 512px to 4K UHD).
 */
export function applyPixzaWatermark(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
): void {
  const scale = Math.max(0.65, Math.min(2.5, width / 1024))
  const fontSize = Math.round(18 * scale)
  const paddingX = Math.round(16 * scale)
  const paddingY = Math.round(9 * scale)
  const margin = Math.round(24 * scale)
  const text = 'OPENCANVA AI'

  ctx.save()
  ctx.font = `bold ${fontSize}px Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif`
  const textMetrics = ctx.measureText(text)
  const textWidth = textMetrics.width
  const iconSize = Math.round(16 * scale)
  const iconGap = Math.round(8 * scale)

  const badgeWidth = textWidth + iconSize + iconGap + paddingX * 2
  const badgeHeight = fontSize + paddingY * 2
  const x = width - badgeWidth - margin
  const y = height - badgeHeight - margin
  const radius = badgeHeight / 2

  // 1. Frosted Dark Pill Background with shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
  ctx.shadowBlur = Math.round(12 * scale)
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = Math.round(4 * scale)

  ctx.fillStyle = 'rgba(10, 10, 16, 0.75)'
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') {
    ctx.roundRect(x, y, badgeWidth, badgeHeight, radius)
  } else {
    // Canvas roundRect fallback
    ctx.arc(x + radius, y + radius, radius, Math.PI / 2, (Math.PI * 3) / 2)
    ctx.lineTo(x + badgeWidth - radius, y)
    ctx.arc(x + badgeWidth - radius, y + radius, radius, (Math.PI * 3) / 2, Math.PI / 2)
    ctx.closePath()
  }
  ctx.fill()

  // Reset shadow for borders & text
  ctx.shadowColor = 'transparent'
  ctx.shadowBlur = 0
  ctx.shadowOffsetX = 0
  ctx.shadowOffsetY = 0

  // 2. Subtle translucent border
  ctx.lineWidth = Math.max(1, Math.round(1.5 * scale))
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)'
  ctx.stroke()

  // 3. Pixza 8-pointed star icon (flame orange)
  const iconX = x + paddingX + iconSize / 2
  const iconY = y + badgeHeight / 2
  const r = iconSize / 2
  const diag = r * 0.72

  ctx.lineWidth = Math.max(1.5, Math.round(2.2 * scale))
  ctx.strokeStyle = '#f97316'
  ctx.lineCap = 'round'

  ctx.beginPath()
  // Cardinal lines
  ctx.moveTo(iconX, iconY - r)
  ctx.lineTo(iconX, iconY + r)
  ctx.moveTo(iconX - r, iconY)
  ctx.lineTo(iconX + r, iconY)
  // Diagonal lines
  ctx.moveTo(iconX - diag, iconY - diag)
  ctx.lineTo(iconX + diag, iconY + diag)
  ctx.moveTo(iconX - diag, iconY + diag)
  ctx.lineTo(iconX + diag, iconY - diag)
  ctx.stroke()

  // 4. Clean bold typography
  ctx.fillStyle = '#ffffff'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + paddingX + iconSize + iconGap, iconY + 1)

  ctx.restore()
}
