export interface FreeStockPhoto {
  id: string
  url: string
  thumb: string
  title: string
  source: 'Wikimedia' | 'Picsum' | 'Pollinations'
}

export interface FreeVectorIcon {
  id: string
  name: string
  svgUrl: string
}

const loadedFonts = new Set<string>(['Outfit', 'Plus Jakarta Sans', 'Inter', 'JetBrains Mono'])

export const GOOGLE_FONT_LIST = [
  'Outfit',
  'Plus Jakarta Sans',
  'Inter',
  'Poppins',
  'Montserrat',
  'Playfair Display',
  'Lora',
  'Bebas Neue',
  'Oswald',
  'Space Grotesk',
  'Pacifico',
  'Dancing Script',
  'Anton',
  'Raleway',
  'Merriweather',
  'JetBrains Mono',
  'Georgia',
  'Arial',
]

export function ensureGoogleFontLoaded(fontFamily: string) {
  if (!fontFamily || loadedFonts.has(fontFamily)) return
  if (fontFamily === 'Georgia' || fontFamily === 'Arial' || fontFamily === 'Impact') {
    loadedFonts.add(fontFamily)
    return
  }
  loadedFonts.add(fontFamily)
  const slug = fontFamily.trim().replace(/\s+/g, '+')
  const link = document.createElement('link')
  link.rel = 'stylesheet'
  link.href = `https://fonts.googleapis.com/css2?family=${slug}:ital,wght@0,400;0,600;0,700;0,800;1,400;1,700&display=swap`
  document.head.appendChild(link)
}

export async function searchFreeStockPhotos(query: string): Promise<FreeStockPhoto[]> {
  const q = query.trim()
  if (!q) {
    // Curated high-res open photos from Picsum
    const seeds = ['nature', 'architecture', 'workspace', 'neon', 'ocean', 'mountain', 'minimal', 'city']
    return seeds.map((s, idx) => ({
      id: `picsum-${idx}`,
      url: `https://picsum.photos/seed/${s}/1080/1080`,
      thumb: `https://picsum.photos/seed/${s}/400/400`,
      title: s.charAt(0).toUpperCase() + s.slice(1),
      source: 'Picsum',
    }))
  }

  try {
    const endpoint = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrnamespace=6&gsrsearch=${encodeURIComponent(
      q
    )}&gsrlimit=12&prop=imageinfo&iiprop=url|mime&iiurlwidth=600&format=json&origin=*`
    const res = await fetch(endpoint)
    if (!res.ok) throw new Error('Wikimedia search failed')
    const data = await res.json()
    const pages = Object.values(data?.query?.pages || {}) as Array<{
      pageid: number
      title: string
      imageinfo?: Array<{ url: string; thumburl?: string; mime?: string }>
    }>

    const photos: FreeStockPhoto[] = []
    for (const p of pages) {
      const info = p.imageinfo?.[0]
      if (!info?.url) continue
      if (info.mime && !info.mime.startsWith('image/')) continue
      photos.push({
        id: `wm-${p.pageid}`,
        url: info.url,
        thumb: info.thumburl || info.url,
        title: p.title.replace(/^File:/, '').replace(/\.[^.]+$/, ''),
        source: 'Wikimedia',
      })
    }
    if (photos.length > 0) return photos
  } catch {
    // Fallback to Pollinations zero-key AI stock
  }

  return [1, 2, 3, 4].map((n) => {
    const url = `https://image.pollinations.ai/prompt/${encodeURIComponent(q)}?width=1024&height=1024&seed=${n * 42}&nologo=true`
    return {
      id: `poll-${n}`,
      url,
      thumb: url,
      title: `${q} #${n}`,
      source: 'Pollinations',
    }
  })
}

export async function searchFreeIcons(query: string): Promise<FreeVectorIcon[]> {
  const q = query.trim() || 'sparkles'
  const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(q)}&limit=24`)
  if (!res.ok) return []
  const json = await res.json()
  const icons: string[] = Array.isArray(json.icons) ? json.icons : []
  return icons.map((id) => ({
    id,
    name: id.split(':')[1] || id,
    svgUrl: `https://api.iconify.design/${id}.svg`,
  }))
}
