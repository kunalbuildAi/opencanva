import type { DesignElement, DesignPage } from '@/stores/designStore'

function parseGradientStops(css: string): { angle: number; stops: Array<{ color: string; offset: number }> } | null {
  if (!css.startsWith('linear-gradient')) return null
  const inner = css.slice(css.indexOf('(') + 1, css.lastIndexOf(')'))
  const parts = inner.split(',').map((s) => s.trim())
  if (parts.length < 2) return null

  let angle = 135
  let startIdx = 0
  if (parts[0].endsWith('deg')) {
    angle = parseFloat(parts[0]) || 135
    startIdx = 1
  }

  const colorParts = parts.slice(startIdx)
  const stops = colorParts.map((part, idx) => {
    const tokens = part.split(/\s+/)
    const color = tokens[0]
    let offset = colorParts.length > 1 ? idx / (colorParts.length - 1) : 0
    if (tokens[1] && tokens[1].endsWith('%')) {
      offset = parseFloat(tokens[1]) / 100
    }
    return { color, offset: Math.min(1, Math.max(0, offset)) }
  })

  return { angle, stops }
}

function fillBackground(ctx: CanvasRenderingContext2D, bg: string, width: number, height: number) {
  const grad = parseGradientStops(bg)
  if (grad) {
    const rad = ((grad.angle - 90) * Math.PI) / 180
    const cx = width / 2
    const cy = height / 2
    const r = Math.hypot(width, height) / 2
    const x0 = cx - Math.cos(rad) * r
    const y0 = cy - Math.sin(rad) * r
    const x1 = cx + Math.cos(rad) * r
    const y1 = cy + Math.sin(rad) * r
    const g = ctx.createLinearGradient(x0, y0, x1, y1)
    for (const s of grad.stops) {
      g.addColorStop(s.offset, s.color)
    }
    ctx.fillStyle = g
  } else {
    ctx.fillStyle = bg || '#ffffff'
  }
  ctx.fillRect(0, 0, width, height)
}

function drawStar(ctx: CanvasRenderingContext2D, cx: number, cy: number, spikes: number, outerR: number, innerR: number) {
  let rot = (Math.PI / 2) * 3
  const step = Math.PI / spikes
  ctx.beginPath()
  ctx.moveTo(cx, cy - outerR)
  for (let i = 0; i < spikes; i++) {
    ctx.lineTo(cx + Math.cos(rot) * outerR, cy + Math.sin(rot) * outerR)
    rot += step
    ctx.lineTo(cx + Math.cos(rot) * innerR, cy + Math.sin(rot) * innerR)
    rot += step
  }
  ctx.lineTo(cx, cy - outerR)
  ctx.closePath()
}

function drawRoundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = (err) => reject(err)
    img.src = src
  })
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n')
  const lines: string[] = []
  for (const para of paragraphs) {
    if (!para.trim()) {
      lines.push('')
      continue
    }
    const words = para.split(' ')
    let current = words[0] || ''
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`
      if (ctx.measureText(test).width <= maxWidth) {
        current = test
      } else {
        lines.push(current)
        current = words[i]
      }
    }
    lines.push(current)
  }
  return lines
}

async function drawElement(ctx: CanvasRenderingContext2D, el: DesignElement) {
  if (el.hidden) return
  ctx.save()
  ctx.globalAlpha = el.opacity ?? 1

  const cx = el.x + el.width / 2
  const cy = el.y + el.height / 2
  ctx.translate(cx, cy)
  ctx.rotate(((el.rotation || 0) * Math.PI) / 180)
  ctx.translate(-el.width / 2, -el.height / 2)

  if (el.type === 'shape') {
    const fill = el.fill || 'transparent'
    const stroke = el.stroke || 'transparent'
    const sw = el.strokeWidth || 0

    if (el.shapeKind === 'circle') {
      ctx.beginPath()
      ctx.ellipse(el.width / 2, el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2)
    } else if (el.shapeKind === 'triangle') {
      ctx.beginPath()
      ctx.moveTo(el.width / 2, 0)
      ctx.lineTo(el.width, el.height)
      ctx.lineTo(0, el.height)
      ctx.closePath()
    } else if (el.shapeKind === 'star') {
      const r = Math.min(el.width, el.height) / 2
      drawStar(ctx, el.width / 2, el.height / 2, 5, r, r * 0.45)
    } else if (el.shapeKind === 'line') {
      ctx.beginPath()
      ctx.moveTo(0, el.height / 2)
      ctx.lineTo(el.width, el.height / 2)
      ctx.strokeStyle = fill !== 'transparent' ? fill : stroke
      ctx.lineWidth = Math.max(2, sw || 6)
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.restore()
      return
    } else if (el.shapeKind === 'arrow') {
      const midY = el.height / 2
      const head = Math.min(el.height * 0.6, 36)
      ctx.beginPath()
      ctx.moveTo(0, midY)
      ctx.lineTo(el.width - head * 0.5, midY)
      ctx.strokeStyle = fill !== 'transparent' ? fill : stroke
      ctx.lineWidth = Math.max(4, sw || 8)
      ctx.lineCap = 'round'
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(el.width, midY)
      ctx.lineTo(el.width - head, midY - head * 0.65)
      ctx.lineTo(el.width - head, midY + head * 0.65)
      ctx.closePath()
      ctx.fillStyle = fill !== 'transparent' ? fill : stroke
      ctx.fill()
      ctx.restore()
      return
    } else {
      const r = el.shapeKind === 'pill' ? Math.min(el.width, el.height) / 2 : el.borderRadius || 0
      drawRoundedRect(ctx, 0, 0, el.width, el.height, r)
    }

    if (fill !== 'transparent') {
      ctx.fillStyle = fill
      ctx.fill()
    }
    if (stroke !== 'transparent' && sw > 0) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = sw
      ctx.stroke()
    }
  } else if (el.type === 'text') {
    const fontSize = el.fontSize || 36
    const fontWeight = el.fontWeight || '600'
    const fontStyle = el.fontStyle || 'normal'
    const fontFamily = el.fontFamily || 'Plus Jakarta Sans, sans-serif'
    const lineHeight = (el.lineHeight || 1.25) * fontSize

    if (el.textBgColor && el.textBgColor !== 'transparent') {
      ctx.fillStyle = el.textBgColor
      drawRoundedRect(ctx, -12, -8, el.width + 24, el.height + 16, 14)
      ctx.fill()
    }

    ctx.font = `${fontStyle} ${fontWeight} ${fontSize}px ${fontFamily}`
    ctx.fillStyle = el.color || '#0E1318'
    ctx.textBaseline = 'top'

    if (el.textShadow) {
      ctx.shadowColor = 'rgba(0,0,0,0.45)'
      ctx.shadowBlur = Math.max(4, fontSize * 0.14)
      ctx.shadowOffsetX = 0
      ctx.shadowOffsetY = Math.max(2, fontSize * 0.06)
    }

    const rawText = el.uppercase ? (el.text || '').toUpperCase() : el.text || ''
    const lines = wrapTextLines(ctx, rawText, el.width)
    const align = el.textAlign || 'left'
    ctx.textAlign = align

    const xOffset = align === 'center' ? el.width / 2 : align === 'right' ? el.width : 0
    lines.forEach((line, i) => {
      const yPos = i * lineHeight
      if (el.textStrokeWidth && el.textStrokeWidth > 0 && el.textStrokeColor) {
        ctx.strokeStyle = el.textStrokeColor
        ctx.lineWidth = el.textStrokeWidth * 2
        ctx.lineJoin = 'round'
        ctx.strokeText(line, xOffset, yPos)
      }
      ctx.fillText(line, xOffset, yPos)
      if (el.textDecoration === 'underline' && line.length > 0) {
        const w = ctx.measureText(line).width
        const ux = align === 'center' ? xOffset - w / 2 : align === 'right' ? xOffset - w : xOffset
        ctx.fillRect(ux, yPos + fontSize + 2, w, Math.max(2, fontSize * 0.06))
      }
    })
  } else if (el.type === 'image' && el.src) {
    try {
      const img = await loadImage(el.src)
      if (el.clipMask && el.clipMask !== 'none') {
        ctx.beginPath()
        if (el.clipMask === 'circle') {
          ctx.ellipse(el.width / 2, el.height / 2, el.width / 2, el.height / 2, 0, 0, Math.PI * 2)
        } else if (el.clipMask === 'arch') {
          const r = el.width / 2
          ctx.moveTo(0, el.height)
          ctx.lineTo(0, r)
          ctx.arc(r, r, r, Math.PI, 0, false)
          ctx.lineTo(el.width, el.height)
          ctx.closePath()
        } else if (el.clipMask === 'diamond') {
          ctx.moveTo(el.width / 2, 0)
          ctx.lineTo(el.width, el.height / 2)
          ctx.lineTo(el.width / 2, el.height)
          ctx.lineTo(0, el.height / 2)
          ctx.closePath()
        } else if (el.clipMask === 'hexagon') {
          const w = el.width
          const h = el.height
          ctx.moveTo(w * 0.5, 0)
          ctx.lineTo(w, h * 0.25)
          ctx.lineTo(w, h * 0.75)
          ctx.lineTo(w * 0.5, h)
          ctx.lineTo(0, h * 0.75)
          ctx.lineTo(0, h * 0.25)
          ctx.closePath()
        }
        ctx.clip()
      } else if (el.borderRadius && el.borderRadius > 0) {
        drawRoundedRect(ctx, 0, 0, el.width, el.height, el.borderRadius)
        ctx.clip()
      }
      if (el.flipX || el.flipY) {
        ctx.translate(el.flipX ? el.width : 0, el.flipY ? el.height : 0)
        ctx.scale(el.flipX ? -1 : 1, el.flipY ? -1 : 1)
      }
      if (el.filters) {
        const f = el.filters
        ctx.filter = `brightness(${f.brightness}%) contrast(${f.contrast}%) saturate(${f.saturate}%) blur(${f.blur}px) grayscale(${f.grayscale}%) sepia(${f.sepia}%)`
      }
      ctx.drawImage(img, 0, 0, el.width, el.height)
    } catch {
      // Skip broken image cleanly
    }
  } else if (el.type === 'path' && el.points && el.points.length > 1) {
    ctx.beginPath()
    ctx.moveTo(el.points[0].x, el.points[0].y)
    for (let i = 1; i < el.points.length; i++) {
      ctx.lineTo(el.points[i].x, el.points[i].y)
    }
    ctx.strokeStyle = el.stroke || '#7D2AE8'
    ctx.lineWidth = el.strokeWidth || 6
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.stroke()
  }

  ctx.restore()
}

export async function renderPageToDataUrl(
  page: DesignPage,
  width: number,
  height: number,
  format: 'png' | 'jpeg' = 'png'
): Promise<string> {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Could not initialize 2D export context')

  fillBackground(ctx, page.background, width, height)
  for (const el of page.elements) {
    await drawElement(ctx, el)
  }

  return canvas.toDataURL(format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.95)
}

export function triggerDownload(url: string, filename: string) {
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
}

export async function exportPageAsImage(
  page: DesignPage,
  width: number,
  height: number,
  title: string,
  format: 'png' | 'jpeg'
) {
  const dataUrl = await renderPageToDataUrl(page, width, height, format)
  const safeName = (title || 'pixza-design').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')
  triggerDownload(dataUrl, `${safeName}.${format}`)
}

export function exportPageAsSvg(page: DesignPage, width: number, height: number, title: string) {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

  const items = page.elements
    .filter((e) => !e.hidden)
    .map((el) => {
      const cx = el.x + el.width / 2
      const cy = el.y + el.height / 2
      const transform = `translate(${el.x}, ${el.y}) rotate(${el.rotation || 0} ${el.width / 2} ${el.height / 2})`
      if (el.type === 'shape') {
        if (el.shapeKind === 'circle') {
          return `<ellipse cx="${cx}" cy="${cy}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${el.fill || 'none'}" stroke="${el.stroke || 'none'}" stroke-width="${el.strokeWidth || 0}" opacity="${el.opacity}" />`
        }
        const rx = el.shapeKind === 'pill' ? Math.min(el.width, el.height) / 2 : el.borderRadius || 0
        return `<rect transform="${transform}" width="${el.width}" height="${el.height}" rx="${rx}" fill="${el.fill || 'none'}" stroke="${el.stroke || 'none'}" stroke-width="${el.strokeWidth || 0}" opacity="${el.opacity}" />`
      }
      if (el.type === 'text') {
        const fs = el.fontSize || 36
        const anchor = el.textAlign === 'center' ? 'middle' : el.textAlign === 'right' ? 'end' : 'start'
        const tx = el.textAlign === 'center' ? el.width / 2 : el.textAlign === 'right' ? el.width : 0
        const lines = (el.text || '').split('\n')
        const tspans = lines
          .map((l, idx) => `<tspan x="${tx}" dy="${idx === 0 ? fs : fs * (el.lineHeight || 1.25)}">${esc(l)}</tspan>`)
          .join('')
        return `<text transform="${transform}" font-family="${esc(el.fontFamily || 'sans-serif')}" font-size="${fs}" font-weight="${el.fontWeight || '600'}" fill="${el.color || '#000'}" text-anchor="${anchor}" opacity="${el.opacity}">${tspans}</text>`
      }
      if (el.type === 'image' && el.src) {
        return `<image transform="${transform}" href="${esc(el.src)}" width="${el.width}" height="${el.height}" opacity="${el.opacity}" preserveAspectRatio="none" />`
      }
      return ''
    })
    .join('\n  ')

  const bgFill = page.background.startsWith('linear-gradient') ? '#7D2AE8' : page.background
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <rect width="100%" height="100%" fill="${esc(bgFill)}" />
  ${items}
</svg>`

  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const safeName = (title || 'pixza-design').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')
  triggerDownload(url, `${safeName}.svg`)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/**
 * Pure client-side PDF 1.4 multi-page generator (zero external libraries).
 */
export async function exportPagesAsPdf(
  pages: DesignPage[],
  width: number,
  height: number,
  title: string
) {
  const pageImages: Array<{ bytes: Uint8Array; w: number; h: number }> = []
  for (const p of pages) {
    const dataUrl = await renderPageToDataUrl(p, width, height, 'jpeg')
    const base64 = dataUrl.split(',')[1]
    const bin = atob(base64)
    const bytes = new Uint8Array(bin.length)
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
    pageImages.push({ bytes, w: width, h: height })
  }

  const encoder = new TextEncoder()
  const chunks: Uint8Array[] = []
  const offsets: number[] = []
  let totalLength = 0

  const pushStr = (s: string) => {
    const b = encoder.encode(s)
    chunks.push(b)
    totalLength += b.length
  }
  const pushBytes = (b: Uint8Array) => {
    chunks.push(b)
    totalLength += b.length
  }

  pushStr('%PDF-1.4\n')
  const startObj = (id: number) => {
    offsets[id] = totalLength
    pushStr(`${id} 0 obj\n`)
  }

  const pageCount = pageImages.length
  // 1 = Catalog, 2 = Pages, then per page: (3 + i*3) = Page, (4 + i*3) = Contents, (5 + i*3) = Image
  const pageIds = pageImages.map((_, i) => 3 + i * 3)

  startObj(1)
  pushStr('<< /Type /Catalog /Pages 2 0 R >>\nendobj\n')

  startObj(2)
  pushStr(`<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageCount} >>\nendobj\n`)

  pageImages.forEach((img, i) => {
    const pageId = 3 + i * 3
    const contentId = 4 + i * 3
    const imgId = 5 + i * 3
    const ptW = Math.round(img.w * 0.75)
    const ptH = Math.round(img.h * 0.75)

    startObj(pageId)
    pushStr(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${ptW} ${ptH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>\nendobj\n`
    )

    const streamCmd = `q\n${ptW} 0 0 ${ptH} 0 0 cm\n/Im0 Do\nQ\n`
    startObj(contentId)
    pushStr(`<< /Length ${streamCmd.length} >>\nstream\n${streamCmd}endstream\nendobj\n`)

    startObj(imgId)
    pushStr(
      `<< /Type /XObject /Subtype /Image /Width ${img.w} /Height ${img.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${img.bytes.length} >>\nstream\n`
    )
    pushBytes(img.bytes)
    pushStr('\nendstream\nendobj\n')
  })

  const xrefOffset = totalLength
  const totalObjs = 3 + pageCount * 3
  pushStr(`xref\n0 ${totalObjs}\n0000000000 65535 f \n`)
  for (let i = 1; i < totalObjs; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`)
  }
  pushStr(`trailer\n<< /Size ${totalObjs} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF`)

  const pdfBlob = new Blob(chunks as BlobPart[], { type: 'application/pdf' })
  const url = URL.createObjectURL(pdfBlob)
  const safeName = (title || 'pixza-design').toLowerCase().replace(/[^a-z0-9-_]+/g, '-')
  triggerDownload(url, `${safeName}.pdf`)
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}

/**
 * 100% free client-side background remover using corner color sampling + flood/feathering.
 */
export async function removeImageBackgroundClient(src: string, tolerance = 42): Promise<string> {
  const img = await loadImage(src)
  const canvas = document.createElement('canvas')
  canvas.width = img.naturalWidth || img.width
  canvas.height = img.naturalHeight || img.height
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas 2D context unavailable')

  ctx.drawImage(img, 0, 0)
  const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height)
  const data = imageData.data
  const w = canvas.width
  const h = canvas.height

  // Sample average corner color as background reference
  const corners = [
    0,
    (w - 1) * 4,
    (h - 1) * w * 4,
    ((h - 1) * w + (w - 1)) * 4,
  ]
  let bgR = 0
  let bgG = 0
  let bgB = 0
  for (const idx of corners) {
    bgR += data[idx]
    bgG += data[idx + 1]
    bgB += data[idx + 2]
  }
  bgR /= 4
  bgG /= 4
  bgB /= 4

  for (let i = 0; i < data.length; i += 4) {
    const dr = data[i] - bgR
    const dg = data[i + 1] - bgG
    const db = data[i + 2] - bgB
    const dist = Math.sqrt(dr * dr + dg * dg + db * db)
    if (dist < tolerance) {
      data[i + 3] = 0
    } else if (dist < tolerance + 20) {
      const factor = (dist - tolerance) / 20
      data[i + 3] = Math.round(data[i + 3] * factor)
    }
  }

  ctx.putImageData(imageData, 0, 0)
  return canvas.toDataURL('image/png')
}

/**
 * Extract top 6 dominant hex colors from an image on HTML5 Canvas ($0 local).
 */
export async function extractPaletteFromImage(src: string): Promise<string[]> {
  const img = await loadImage(src)
  const canvas = document.createElement('canvas')
  canvas.width = 48
  canvas.height = 48
  const ctx = canvas.getContext('2d')
  if (!ctx) return []
  ctx.drawImage(img, 0, 0, 48, 48)
  const data = ctx.getImageData(0, 0, 48, 48).data
  const buckets = new Map<string, number>()

  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] < 128) continue
    // Quantize to 24-step buckets to group similar shades
    const r = Math.min(255, Math.round(data[i] / 24) * 24)
    const g = Math.min(255, Math.round(data[i + 1] / 24) * 24)
    const b = Math.min(255, Math.round(data[i + 2] / 24) * 24)
    const hex = `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`.toUpperCase()
    buckets.set(hex, (buckets.get(hex) || 0) + 1)
  }

  return [...buckets.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([hex]) => hex)
}
