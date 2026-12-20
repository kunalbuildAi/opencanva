import {
  Eye,
  EyeOff,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LayoutTemplate,
  Loader2,
  Lock,
  Palette,
  PenTool,
  Search,
  Shapes,
  Sparkles,
  Trash2,
  Type,
  Unlock,
  Upload,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import { getApiBaseUrl } from '@/lib/api'
import { CANVA_BRAND_COLORS, CANVA_GRADIENTS, DESIGN_TEMPLATES } from '@/lib/designTemplates'
import {
  type FreeStockPhoto,
  type FreeVectorIcon,
  searchFreeIcons,
  searchFreeStockPhotos,
} from '@/lib/freeStock'
import { type ShapeKind, useDesignStore } from '@/stores/designStore'

type SidebarTab = 'templates' | 'elements' | 'stock' | 'text' | 'ai' | 'uploads' | 'draw' | 'layers' | 'background'

const TABS: Array<{ id: SidebarTab; label: string; icon: typeof LayoutTemplate }> = [
  { id: 'templates', label: 'Design', icon: LayoutTemplate },
  { id: 'elements', label: 'Elements', icon: Shapes },
  { id: 'stock', label: 'Stock', icon: ImageIcon },
  { id: 'text', label: 'Text', icon: Type },
  { id: 'ai', label: 'Magic AI', icon: Sparkles },
  { id: 'uploads', label: 'Uploads', icon: Upload },
  { id: 'draw', label: 'Draw', icon: PenTool },
  { id: 'layers', label: 'Layers', icon: Layers },
  { id: 'background', label: 'Bg', icon: Palette },
]

export function DesignSidebar() {
  const [activeTab, setActiveTab] = useState<SidebarTab>('templates')
  const [uploads, setUploads] = useState<string[]>([])
  const [aiPrompt, setAiPrompt] = useState('')
  const [aiGenerating, setAiGenerating] = useState(false)
  const [aiGeneratedImages, setAiGeneratedImages] = useState<string[]>([])
  const [stockMode, setStockMode] = useState<'photos' | 'icons'>('photos')
  const [stockQuery, setStockQuery] = useState('')
  const [stockLoading, setStockLoading] = useState(false)
  const [stockPhotos, setStockPhotos] = useState<FreeStockPhoto[]>([])
  const [stockIcons, setStockIcons] = useState<FreeVectorIcon[]>([])
  const [qrInput, setQrInput] = useState('https://github.com/kunalbuildAi/opencanva')
  const [qrColor, setQrColor] = useState('0E1318')
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const brandPalette: string[] = (() => {
    try {
      const raw = localStorage.getItem('pixza_brand_palette_v1')
      return raw ? JSON.parse(raw) : []
    } catch {
      return []
    }
  })()

  useEffect(() => {
    if (activeTab === 'stock' && stockPhotos.length === 0 && stockIcons.length === 0) {
      setStockLoading(true)
      Promise.all([searchFreeStockPhotos(''), searchFreeIcons('sparkles')])
        .then(([photos, icons]) => {
          setStockPhotos(photos)
          setStockIcons(icons)
        })
        .finally(() => setStockLoading(false))
    }
  }, [activeTab, stockPhotos.length, stockIcons.length])

  const handleStockSearch = async (e?: React.FormEvent) => {
    e?.preventDefault()
    setStockLoading(true)
    try {
      if (stockMode === 'photos') {
        setStockPhotos(await searchFreeStockPhotos(stockQuery))
      } else {
        setStockIcons(await searchFreeIcons(stockQuery))
      }
    } finally {
      setStockLoading(false)
    }
  }

  const canvasWidth = useDesignStore((s) => s.canvasWidth)
  const canvasHeight = useDesignStore((s) => s.canvasHeight)
  const pages = useDesignStore((s) => s.pages)
  const activePageId = useDesignStore((s) => s.activePageId)
  const selectedId = useDesignStore((s) => s.selectedId)
  const isDrawMode = useDesignStore((s) => s.isDrawMode)
  const drawColor = useDesignStore((s) => s.drawColor)
  const drawStrokeWidth = useDesignStore((s) => s.drawStrokeWidth)

  const addElement = useDesignStore((s) => s.addElement)
  const loadTemplate = useDesignStore((s) => s.loadTemplate)
  const setPageBackground = useDesignStore((s) => s.setPageBackground)
  const setSelectedId = useDesignStore((s) => s.setSelectedId)
  const updateElement = useDesignStore((s) => s.updateElement)
  const deleteElement = useDesignStore((s) => s.deleteElement)
  const setDrawMode = useDesignStore((s) => s.setDrawMode)
  const setDrawColor = useDesignStore((s) => s.setDrawColor)
  const setDrawStrokeWidth = useDesignStore((s) => s.setDrawStrokeWidth)

  const activePage = pages.find((p) => p.id === activePageId)

  const handleTabClick = (tab: SidebarTab) => {
    setActiveTab(tab)
    setDrawMode(tab === 'draw')
  }

  const addShape = (shapeKind: ShapeKind, color = '#00C4CC') => {
    const w = shapeKind === 'line' || shapeKind === 'arrow' ? 360 : 280
    const h = shapeKind === 'line' ? 16 : shapeKind === 'arrow' ? 60 : shapeKind === 'pill' ? 90 : 280
    addElement({
      type: 'shape',
      name: `${shapeKind.charAt(0).toUpperCase() + shapeKind.slice(1)}`,
      shapeKind,
      x: Math.round((canvasWidth - w) / 2),
      y: Math.round((canvasHeight - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      fill: color,
      stroke: 'transparent',
      strokeWidth: 0,
      borderRadius: shapeKind === 'pill' ? 999 : 16,
    })
  }

  const addTextPreset = (
    text: string,
    fontSize: number,
    fontWeight: string,
    fontFamily = 'Outfit',
    color = '#0E1318'
  ) => {
    const w = Math.min(820, Math.round(canvasWidth * 0.75))
    const h = Math.round(fontSize * 1.6)
    addElement({
      type: 'text',
      name: text.slice(0, 18),
      x: Math.round((canvasWidth - w) / 2),
      y: Math.round((canvasHeight - h) / 2),
      width: w,
      height: h,
      rotation: 0,
      opacity: 1,
      text,
      fontSize,
      fontFamily,
      fontWeight,
      fontStyle: 'normal',
      textDecoration: 'none',
      textAlign: 'center',
      color,
      letterSpacing: 0,
      lineHeight: 1.2,
    })
  }

  const addImageToCanvas = (src: string, name = 'Image') => {
    const size = Math.min(640, Math.round(Math.min(canvasWidth, canvasHeight) * 0.55))
    addElement({
      type: 'image',
      name,
      src,
      x: Math.round((canvasWidth - size) / 2),
      y: Math.round((canvasHeight - size) / 2),
      width: size,
      height: size,
      rotation: 0,
      opacity: 1,
      borderRadius: 0,
      filters: { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0 },
    })
  }

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files
    if (!files) return
    Array.from(files).forEach((file) => {
      const reader = new FileReader()
      reader.onload = () => {
        const result = reader.result as string
        setUploads((prev) => [result, ...prev])
        addImageToCanvas(result, file.name)
      }
      reader.readAsDataURL(file)
    })
    e.target.value = ''
  }

  const handlePixzaAIGenerate = async () => {
    if (!aiPrompt.trim() || aiGenerating) return
    setAiGenerating(true)
    try {
      const baseUrl = getApiBaseUrl()
      const res = await fetch(`${baseUrl}/v1/images/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'z-image-turbo',
          prompt: aiPrompt.trim(),
          size: '1024x1024',
          n: 1,
        }),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => ({}))
        throw new Error(err.error?.message || `Generation failed (${res.status})`)
      }
      const json = await res.json()
      const url = json.data?.[0]?.url || (json.data?.[0]?.b64_json ? `data:image/png;base64,${json.data[0].b64_json}` : null)
      if (!url) throw new Error('No image returned')
      setAiGeneratedImages((prev) => [url, ...prev])
      addImageToCanvas(url, `AI: ${aiPrompt.slice(0, 16)}`)
      toast.success('AI image generated & added to your Canva artboard!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI Generation failed')
    } finally {
      setAiGenerating(false)
    }
  }

  return (
    <div className="flex h-full select-none">
      {/* Canva Dark Left Icon Rail */}
      <nav className="w-[72px] bg-[#18191B] border-r border-white/[0.06] flex flex-col items-center py-3 gap-1 shrink-0">
        {TABS.map((tab) => {
          const Icon = tab.icon
          const active = activeTab === tab.id
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              className={`w-14 py-2.5 rounded-xl flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                active
                  ? 'bg-[#252627] text-[#00C4CC] shadow-inner'
                  : 'text-zinc-400 hover:text-white hover:bg-white/[0.04]'
              }`}
            >
              <Icon className={`w-5 h-5 ${tab.id === 'ai' && active ? 'text-[#00C4CC]' : ''}`} />
              <span className="text-[10px] font-medium tracking-tight">{tab.label}</span>
            </button>
          )
        })}
      </nav>

      {/* Expandable Canva Drawer */}
      <aside className="w-[300px] bg-[#252627] text-white border-r border-white/[0.06] flex flex-col h-full overflow-hidden shrink-0">
        <div className="px-4 py-3.5 border-b border-white/[0.08] flex items-center justify-between">
          <h2 className="text-sm font-bold tracking-tight capitalize">
            {activeTab === 'ai' ? 'OpenCanva Magic Studio' : activeTab}
          </h2>
          {activeTab === 'ai' && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white">
              AI
            </span>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* TEMPLATES TAB */}
          {activeTab === 'templates' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-400">Click any template to load editable layers onto your canvas.</p>
              <div className="grid grid-cols-1 gap-3">
                {DESIGN_TEMPLATES.map((tpl) => (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => {
                      loadTemplate(tpl.width, tpl.height, tpl.pages, tpl.name)
                      toast.success(`Loaded "${tpl.name}"`)
                    }}
                    className="group text-left rounded-xl overflow-hidden bg-[#18191B] border border-white/[0.08] hover:border-[#00C4CC] transition-all cursor-pointer"
                  >
                    <div
                      className="h-24 w-full p-3 flex flex-col justify-between relative overflow-hidden"
                      style={{ background: tpl.previewGradient }}
                    >
                      <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-black/10 pointer-events-none" />
                      <span className="relative z-10 self-end text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/50 text-white backdrop-blur-sm">
                        {tpl.badge}
                      </span>
                      <span className="relative z-10 text-xs font-extrabold text-white drop-shadow">{tpl.name}</span>
                    </div>
                    <div className="px-3 py-2 flex items-center justify-between text-[11px] text-zinc-400 group-hover:text-white">
                      <span>{tpl.category}</span>
                      <span className="text-[#00C4CC] font-semibold">Use Template →</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ELEMENTS TAB */}
          {activeTab === 'elements' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-zinc-300 mb-2">Shapes</div>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      ['rect', 'Square', '#00C4CC'],
                      ['circle', 'Circle', '#7D2AE8'],
                      ['triangle', 'Triangle', '#FF4F81'],
                      ['star', 'Star', '#FFB800'],
                      ['pill', 'Pill', '#5A32FA'],
                      ['arrow', 'Arrow', '#00C4CC'],
                      ['line', 'Line', '#ffffff'],
                    ] as const
                  ).map(([kind, label, color]) => (
                    <button
                      key={kind}
                      type="button"
                      onClick={() => addShape(kind, color)}
                      className="aspect-square rounded-xl bg-[#18191B] hover:bg-white/[0.08] border border-white/[0.08] hover:border-[#00C4CC]/60 flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer p-2"
                    >
                      <div
                        className="w-8 h-8 flex items-center justify-center"
                        style={{
                          background: kind === 'rect' || kind === 'circle' || kind === 'pill' ? color : 'transparent',
                          borderRadius: kind === 'circle' ? '999px' : kind === 'pill' ? '999px' : '4px',
                          height: kind === 'pill' ? '16px' : kind === 'line' ? '4px' : '32px',
                        }}
                      >
                        {kind === 'triangle' && (
                          <div
                            className="w-0 h-0 border-l-[14px] border-r-[14px] border-b-[26px] border-l-transparent border-r-transparent"
                            style={{ borderBottomColor: color }}
                          />
                        )}
                        {kind === 'star' && <span style={{ color }} className="text-2xl leading-none">★</span>}
                        {kind === 'arrow' && <span style={{ color }} className="text-xl font-bold">→</span>}
                        {kind === 'line' && <div className="w-8 h-1 rounded" style={{ background: color }} />}
                      </div>
                      <span className="text-[10px] text-zinc-400">{label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-300 mb-2">Canva Brand Swatches</div>
                <div className="grid grid-cols-6 gap-2">
                  {CANVA_BRAND_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => addShape('rect', c)}
                      className="w-9 h-9 rounded-lg border border-white/15 hover:scale-110 transition-transform cursor-pointer"
                      style={{ background: c }}
                      title={`Add ${c} block`}
                    />
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <div className="text-xs font-semibold text-zinc-300">Sticky Notes & Callouts</div>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { label: 'Yellow Note', bg: '#FEF08A', color: '#0E1318' },
                    { label: 'Teal Note', bg: '#CCFBF1', color: '#0F766E' },
                    { label: 'Pink Note', bg: '#FCE7F3', color: '#9D174D' },
                  ].map((note) => (
                    <button
                      key={note.label}
                      type="button"
                      onClick={() => {
                        addElement({
                          type: 'text',
                          name: note.label,
                          x: Math.round((canvasWidth - 320) / 2),
                          y: Math.round((canvasHeight - 240) / 2),
                          width: 320,
                          height: 240,
                          rotation: -2,
                          opacity: 1,
                          text: 'Sticky Note\nWrite idea here...',
                          fontSize: 28,
                          fontFamily: 'Plus Jakarta Sans',
                          fontWeight: '600',
                          textAlign: 'left',
                          color: note.color,
                          textBgColor: note.bg,
                          textShadow: true,
                          lineHeight: 1.35,
                        })
                      }}
                      className="h-14 rounded-xl text-[11px] font-bold p-2 flex items-end cursor-pointer hover:scale-[1.03] transition-transform shadow"
                      style={{ background: note.bg, color: note.color }}
                    >
                      {note.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] space-y-2">
                <div className="text-xs font-semibold text-zinc-300">QR Code Generator</div>
                <input
                  value={qrInput}
                  onChange={(e) => setQrInput(e.target.value)}
                  placeholder="Enter URL or text..."
                  className="w-full h-8 px-2.5 rounded-lg bg-[#18191B] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00C4CC]"
                />
                <div className="flex items-center gap-2">
                  <select
                    value={qrColor}
                    onChange={(e) => setQrColor(e.target.value)}
                    className="h-8 px-2 rounded-lg bg-[#18191B] border border-white/10 text-xs text-white"
                  >
                    <option value="0E1318">Black</option>
                    <option value="7D2AE8">Canva Purple</option>
                    <option value="00C4CC">Canva Teal</option>
                    <option value="5A32FA">Indigo</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => {
                      if (!qrInput.trim()) return
                      const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=500x500&format=svg&color=${qrColor}&data=${encodeURIComponent(
                        qrInput.trim()
                      )}`
                      addImageToCanvas(qrUrl, `QR: ${qrInput.slice(0, 14)}`)
                      toast.success('QR Code added to canvas!')
                    }}
                    className="flex-1 h-8 rounded-lg bg-[#00C4CC] text-[#0E1318] font-bold text-xs cursor-pointer hover:opacity-90"
                  >
                    Generate QR
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TEXT TAB */}
          {activeTab === 'text' && (
            <div className="space-y-3">
              <button
                type="button"
                onClick={() => addTextPreset('Add a heading', 72, '800', 'Outfit')}
                className="w-full py-3.5 px-4 rounded-xl bg-[#7D2AE8] hover:bg-[#6b21cc] text-white font-bold text-sm transition-colors cursor-pointer"
              >
                Add a text box
              </button>

              <div className="space-y-2 pt-2">
                <button
                  type="button"
                  onClick={() => addTextPreset('Add a heading', 68, '800', 'Outfit')}
                  className="w-full p-3 rounded-xl bg-[#18191B] hover:bg-white/[0.08] border border-white/[0.08] text-left cursor-pointer"
                >
                  <span className="text-xl font-extrabold text-white block">Add a heading</span>
                </button>
                <button
                  type="button"
                  onClick={() => addTextPreset('Add a subheading', 42, '600', 'Plus Jakarta Sans')}
                  className="w-full p-3 rounded-xl bg-[#18191B] hover:bg-white/[0.08] border border-white/[0.08] text-left cursor-pointer"
                >
                  <span className="text-base font-semibold text-zinc-200 block">Add a subheading</span>
                </button>
                <button
                  type="button"
                  onClick={() => addTextPreset('Add a little bit of body text', 26, '400', 'Plus Jakarta Sans')}
                  className="w-full p-3 rounded-xl bg-[#18191B] hover:bg-white/[0.08] border border-white/[0.08] text-left cursor-pointer"
                >
                  <span className="text-xs text-zinc-300 block">Add a little bit of body text</span>
                </button>
              </div>

              <div className="pt-2">
                <div className="text-xs font-semibold text-zinc-300 mb-2">Font Combinations</div>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => addTextPreset('GLOW UP', 84, '900', 'Outfit', '#00C4CC')}
                    className="p-3 rounded-xl bg-[#18191B] border border-white/[0.08] hover:border-[#00C4CC] text-center cursor-pointer"
                  >
                    <span className="text-base font-black text-[#00C4CC]">GLOW UP</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => addTextPreset('Editorial', 72, '700', 'Georgia', '#FFB800')}
                    className="p-3 rounded-xl bg-[#18191B] border border-white/[0.08] hover:border-[#FFB800] text-center cursor-pointer"
                  >
                    <span className="text-base font-serif italic font-bold text-[#FFB800]">Editorial</span>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* PIXZA AI TAB */}
          {activeTab === 'ai' && (
            <div className="space-y-3">
              <p className="text-xs text-zinc-300 leading-relaxed">
                Generate custom AI art with <span className="text-[#00C4CC] font-semibold">OpenCanva Magic Studio</span> and
                drop it straight onto your design.
              </p>

              <textarea
                value={aiPrompt}
                onChange={(e) => setAiPrompt(e.target.value)}
                rows={4}
                placeholder="Describe an illustration, product shot, or background (e.g. Minimalist 3D glass perfume bottle on pastel podium)..."
                className="w-full rounded-xl bg-[#18191B] border border-white/10 p-3 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00C4CC]"
              />

              <button
                type="button"
                onClick={handlePixzaAIGenerate}
                disabled={aiGenerating || !aiPrompt.trim()}
                className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] hover:opacity-90 text-white flex items-center justify-center gap-2 shadow-lg transition-all cursor-pointer disabled:opacity-50"
              >
                {aiGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" /> Generating Image...
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" /> Generate & Insert
                  </>
                )}
              </button>

              {aiGeneratedImages.length > 0 && (
                <div className="pt-2 space-y-2">
                  <div className="text-xs font-semibold text-zinc-400">Generated Results</div>
                  <div className="grid grid-cols-2 gap-2">
                    {aiGeneratedImages.map((src, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => addImageToCanvas(src, `OpenCanva AI ${i + 1}`)}
                        className="aspect-square rounded-xl overflow-hidden border border-white/10 hover:border-[#00C4CC] cursor-pointer"
                      >
                        <img src={src} alt="AI generated" className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* UPLOADS TAB */}
          {activeTab === 'uploads' && (
            <div className="space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                onChange={handleFileUpload}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="w-full py-3 px-4 rounded-xl bg-[#7D2AE8] hover:bg-[#6b21cc] text-white font-bold text-xs flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4" /> Upload files
              </button>

              {uploads.length === 0 ? (
                <div className="py-10 text-center text-xs text-zinc-500 border border-dashed border-white/10 rounded-xl">
                  No uploaded images yet. Upload PNG, JPG, or SVG files to use them in your design.
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {uploads.map((src, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => addImageToCanvas(src, `Upload ${idx + 1}`)}
                      className="aspect-square rounded-xl overflow-hidden border border-white/10 hover:border-[#00C4CC] cursor-pointer"
                    >
                      <img src={src} alt="Uploaded" className="w-full h-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DRAW TAB */}
          {activeTab === 'draw' && (
            <div className="space-y-4">
              <div className="p-3 rounded-xl bg-[#00C4CC]/10 border border-[#00C4CC]/30 text-xs text-[#00C4CC]">
                {isDrawMode
                  ? 'Freehand Draw Mode is active! Click and drag anywhere on the artboard.'
                  : 'Draw Mode paused.'}
              </div>

              <div>
                <div className="flex justify-between text-xs text-zinc-300 mb-1.5">
                  <span>Brush Size</span>
                  <span>{drawStrokeWidth}px</span>
                </div>
                <input
                  type="range"
                  min={2}
                  max={48}
                  value={drawStrokeWidth}
                  onChange={(e) => setDrawStrokeWidth(Number(e.target.value))}
                  className="w-full accent-[#00C4CC]"
                />
              </div>

              <div>
                <div className="text-xs text-zinc-300 mb-2">Ink Color</div>
                <div className="grid grid-cols-6 gap-2">
                  {CANVA_BRAND_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setDrawColor(c)}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer ${
                        drawColor === c ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* LAYERS TAB */}
          {activeTab === 'layers' && (
            <div className="space-y-2">
              {(!activePage || activePage.elements.length === 0) && (
                <p className="text-xs text-zinc-500 text-center py-8">No layers on this page yet.</p>
              )}
              {activePage &&
                [...activePage.elements].reverse().map((el) => (
                  <div
                    key={el.id}
                    onClick={() => setSelectedId(el.id)}
                    className={`p-2.5 rounded-xl flex items-center justify-between gap-2 cursor-pointer border transition-all ${
                      selectedId === el.id
                        ? 'bg-[#7D2AE8]/20 border-[#7D2AE8]'
                        : 'bg-[#18191B] border-white/[0.06] hover:border-white/20'
                    }`}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-white truncate">{el.name}</div>
                      <div className="text-[10px] text-zinc-400 capitalize">{el.type}</div>
                    </div>
                    <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                      <button
                        type="button"
                        onClick={() => updateElement(el.id, { hidden: !el.hidden }, true)}
                        className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                        title={el.hidden ? 'Show' : 'Hide'}
                      >
                        {el.hidden ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => updateElement(el.id, { locked: !el.locked }, true)}
                        className="p-1.5 rounded hover:bg-white/10 text-zinc-400 hover:text-white cursor-pointer"
                        title={el.locked ? 'Unlock' : 'Lock'}
                      >
                        {el.locked ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteElement(el.id)}
                        className="p-1.5 rounded hover:bg-red-500/20 text-zinc-400 hover:text-red-400 cursor-pointer"
                        title="Delete"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
            </div>
          )}

          {/* STOCK TAB (Free Photos + 200k+ SVG Icons) */}
          {activeTab === 'stock' && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#18191B]">
                <button
                  type="button"
                  onClick={() => setStockMode('photos')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    stockMode === 'photos' ? 'bg-[#7D2AE8] text-white' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Free Photos
                </button>
                <button
                  type="button"
                  onClick={() => setStockMode('icons')}
                  className={`py-1.5 rounded-lg text-xs font-bold cursor-pointer transition-all ${
                    stockMode === 'icons' ? 'bg-[#00C4CC] text-[#0E1318]' : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  200k+ Icons
                </button>
              </div>

              <form onSubmit={handleStockSearch} className="flex gap-1.5">
                <input
                  value={stockQuery}
                  onChange={(e) => setStockQuery(e.target.value)}
                  placeholder={stockMode === 'photos' ? 'Search CC0 photos...' : 'Search icons (arrow, star...)'}
                  className="flex-1 h-8 px-2.5 rounded-lg bg-[#18191B] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-[#00C4CC]"
                />
                <button
                  type="submit"
                  className="w-8 h-8 rounded-lg bg-[#00C4CC] text-[#0E1318] flex items-center justify-center cursor-pointer hover:opacity-90"
                  title="Search"
                >
                  <Search className="w-3.5 h-3.5" />
                </button>
              </form>

              {stockLoading ? (
                <div className="py-10 flex items-center justify-center text-xs text-zinc-400 gap-2">
                  <Loader2 className="w-4 h-4 animate-spin text-[#00C4CC]" /> Searching free library...
                </div>
              ) : stockMode === 'photos' ? (
                <div className="grid grid-cols-2 gap-2">
                  {stockPhotos.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addImageToCanvas(p.url, p.title)}
                      className="group relative aspect-square rounded-xl overflow-hidden border border-white/10 hover:border-[#00C4CC] cursor-pointer"
                      title={`${p.title} (${p.source})`}
                    >
                      <img src={p.thumb} alt={p.title} className="w-full h-full object-cover" />
                      <span className="absolute bottom-1 right-1 text-[9px] font-bold px-1.5 py-0.5 rounded bg-black/60 text-white opacity-0 group-hover:opacity-100">
                        {p.source}
                      </span>
                    </button>
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-4 gap-2">
                  {stockIcons.map((icon) => (
                    <button
                      key={icon.id}
                      type="button"
                      onClick={() => {
                        addElement({
                          type: 'image',
                          name: icon.name,
                          src: icon.svgUrl,
                          x: Math.round((canvasWidth - 220) / 2),
                          y: Math.round((canvasHeight - 220) / 2),
                          width: 220,
                          height: 220,
                          rotation: 0,
                          opacity: 1,
                        })
                      }}
                      className="aspect-square rounded-xl bg-white/95 hover:bg-white p-2.5 flex items-center justify-center border border-white/10 hover:border-[#00C4CC] cursor-pointer"
                      title={icon.id}
                    >
                      <img src={icon.svgUrl} alt={icon.name} className="w-full h-full object-contain" />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* BACKGROUND TAB */}
          {activeTab === 'background' && (
            <div className="space-y-4">
              <div>
                <div className="text-xs font-semibold text-zinc-300 mb-2">Canva Gradients</div>
                <div className="grid grid-cols-2 gap-2">
                  {CANVA_GRADIENTS.map((g) => (
                    <button
                      key={g.name}
                      type="button"
                      onClick={() => setPageBackground(g.value)}
                      className="h-16 rounded-xl border border-white/10 hover:border-white flex items-end p-2 cursor-pointer transition-all"
                      style={{ background: g.value }}
                    >
                      <span className="text-[10px] font-bold text-white drop-shadow">{g.name}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-zinc-300 mb-2">Solid Colors</div>
                <div className="grid grid-cols-6 gap-2">
                  {CANVA_BRAND_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPageBackground(c)}
                      className="w-9 h-9 rounded-lg border border-white/15 hover:scale-110 transition-transform cursor-pointer"
                      style={{ background: c }}
                    />
                  ))}
                </div>
              </div>

              {brandPalette.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-[#00C4CC] mb-2">Extracted Brand Kit</div>
                  <div className="grid grid-cols-6 gap-2">
                    {brandPalette.map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setPageBackground(c)}
                        className="w-9 h-9 rounded-lg border border-white/25 hover:scale-110 transition-transform cursor-pointer"
                        style={{ background: c }}
                        title={c}
                      />
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  )
}
