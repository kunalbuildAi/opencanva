import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownToLine,
  ArrowUpToLine,
  Bold,
  Copy,
  Eraser,
  FlipHorizontal,
  FlipVertical,
  Group,
  Italic,
  Layers,
  Lock,
  SlidersHorizontal,
  Sparkles,
  Trash2,
  Underline,
  Ungroup,
  Unlock,
} from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { getApiBaseUrl } from '@/lib/api'
import { extractPaletteFromImage, removeImageBackgroundClient } from '@/lib/designExport'
import { CANVA_BRAND_COLORS } from '@/lib/designTemplates'
import { ensureGoogleFontLoaded, GOOGLE_FONT_LIST } from '@/lib/freeStock'
import { type DesignElement, useDesignStore } from '@/stores/designStore'

export function DesignToolbar() {
  const pages = useDesignStore((s) => s.pages)
  const activePageId = useDesignStore((s) => s.activePageId)
  const selectedId = useDesignStore((s) => s.selectedId)
  const selectedIds = useDesignStore((s) => s.selectedIds)
  const updateElement = useDesignStore((s) => s.updateElement)
  const deleteElement = useDesignStore((s) => s.deleteElement)
  const duplicateElement = useDesignStore((s) => s.duplicateElement)
  const reorderElement = useDesignStore((s) => s.reorderElement)
  const alignElement = useDesignStore((s) => s.alignElement)
  const setPageBackground = useDesignStore((s) => s.setPageBackground)
  const groupSelected = useDesignStore((s) => s.groupSelected)
  const ungroupSelected = useDesignStore((s) => s.ungroupSelected)
  const pushHistory = useDesignStore((s) => s.pushHistory)

  const [openMenu, setOpenMenu] = useState<'color' | 'position' | 'filters' | 'opacity' | 'effects' | null>(null)
  const [upscaling, setUpscaling] = useState(false)
  const [removingBg, setRemovingBg] = useState(false)

  const activePage = pages.find((p) => p.id === activePageId)
  const selected: DesignElement | undefined = activePage?.elements.find((e) => e.id === selectedId)

  const handleRemoveBg = async () => {
    if (!selected || selected.type !== 'image' || !selected.src || removingBg) return
    setRemovingBg(true)
    try {
      const cutout = await removeImageBackgroundClient(selected.src)
      updateElement(selected.id, { src: cutout }, true)
      toast.success('Background removed!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Background removal failed (CORS or image error)')
    } finally {
      setRemovingBg(false)
    }
  }

  const handleMagicUpscale = async () => {
    if (!selected || selected.type !== 'image' || !selected.src || upscaling) return
    setUpscaling(true)
    try {
      const baseUrl = getApiBaseUrl()
      const res = await fetch(`${baseUrl}/v1/images/upscale`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_url: selected.src, scale: 2 }),
      })
      if (!res.ok) throw new Error(`Upscale failed (${res.status})`)
      const json = await res.json()
      const url = json.data?.[0]?.url
      if (!url) throw new Error('No upscaled image returned')
      updateElement(selected.id, { src: url }, true)
      toast.success('Image upscaled 2x with OpenCanva Clarity AI!')
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'AI Upscale failed')
    } finally {
      setUpscaling(false)
    }
  }

  if (!selected) {
    return (
      <div className="h-12 bg-white border-b border-slate-200 px-4 flex items-center justify-between text-xs text-slate-500 select-none">
        <div className="flex items-center gap-2">
          <span className="font-semibold text-slate-700">Page Background</span>
          <div className="flex items-center gap-1.5 ml-2">
            {CANVA_BRAND_COLORS.slice(0, 8).map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => setPageBackground(c)}
                className="w-6 h-6 rounded-full border border-slate-300 hover:scale-110 transition-transform cursor-pointer"
                style={{ background: c }}
                title={`Set background ${c}`}
              />
            ))}
            <label className="w-6 h-6 rounded-full border border-slate-300 overflow-hidden cursor-pointer flex items-center justify-center bg-gradient-to-tr from-[#00C4CC] via-[#7D2AE8] to-[#FF4F81]">
              <input
                type="color"
                value={activePage?.background.startsWith('#') ? activePage.background : '#ffffff'}
                onChange={(e) => setPageBackground(e.target.value)}
                className="opacity-0 w-full h-full cursor-pointer"
                title="Custom background color"
              />
            </label>
          </div>
        </div>
        <div className="text-[11px] text-slate-400 hidden sm:block">
          Click any element on the canvas to edit properties, or double-click text to type.
        </div>
      </div>
    )
  }

  const activeColor =
    selected.type === 'text'
      ? selected.color || '#0E1318'
      : selected.type === 'shape'
        ? selected.fill || '#00C4CC'
        : selected.stroke || '#7D2AE8'

  const setElementColor = (c: string) => {
    if (selected.type === 'text') updateElement(selected.id, { color: c }, true)
    else if (selected.type === 'shape') updateElement(selected.id, { fill: c }, true)
    else updateElement(selected.id, { stroke: c }, true)
  }

  return (
    <div className="h-12 bg-white border-b border-slate-200 px-3 flex items-center gap-1.5 text-xs text-slate-800 relative z-30 select-none overflow-x-auto">
      {/* TEXT CONTROLS */}
      {selected.type === 'text' && (
        <>
          <select
            value={selected.fontFamily || 'Outfit'}
            onChange={(e) => {
              ensureGoogleFontLoaded(e.target.value)
              updateElement(selected.id, { fontFamily: e.target.value }, true)
            }}
            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-800 hover:border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#7D2AE8]/30"
          >
            {GOOGLE_FONT_LIST.map((f) => (
              <option key={f} value={f} style={{ fontFamily: f }}>
                {f}
              </option>
            ))}
          </select>

          <div className="flex items-center border border-slate-200 rounded-md h-8">
            <button
              type="button"
              onClick={() =>
                updateElement(selected.id, { fontSize: Math.max(8, (selected.fontSize || 36) - 4) }, true)
              }
              className="px-2 h-full hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
            >
              −
            </button>
            <input
              type="number"
              value={selected.fontSize || 36}
              onChange={(e) =>
                updateElement(selected.id, { fontSize: Math.max(8, Number(e.target.value) || 12) }, true)
              }
              className="w-11 text-center text-xs font-semibold focus:outline-none bg-transparent"
            />
            <button
              type="button"
              onClick={() =>
                updateElement(selected.id, { fontSize: Math.min(300, (selected.fontSize || 36) + 4) }, true)
              }
              className="px-2 h-full hover:bg-slate-100 text-slate-700 font-bold cursor-pointer"
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={() =>
              updateElement(
                selected.id,
                { fontWeight: selected.fontWeight === '800' || selected.fontWeight === '700' ? '400' : '800' },
                true
              )
            }
            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
              selected.fontWeight === '700' || selected.fontWeight === '800' || selected.fontWeight === '900'
                ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]'
                : 'hover:bg-slate-100'
            }`}
            title="Bold"
          >
            <Bold className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              updateElement(
                selected.id,
                { fontStyle: selected.fontStyle === 'italic' ? 'normal' : 'italic' },
                true
              )
            }
            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
              selected.fontStyle === 'italic' ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
            }`}
            title="Italic"
          >
            <Italic className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() =>
              updateElement(
                selected.id,
                { textDecoration: selected.textDecoration === 'underline' ? 'none' : 'underline' },
                true
              )
            }
            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
              selected.textDecoration === 'underline' ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
            }`}
            title="Underline"
          >
            <Underline className="w-4 h-4" />
          </button>

          <div className="h-5 w-px bg-slate-200 mx-0.5" />

          {(['left', 'center', 'right'] as const).map((align) => {
            const Icon = align === 'left' ? AlignLeft : align === 'center' ? AlignCenter : AlignRight
            return (
              <button
                key={align}
                type="button"
                onClick={() => updateElement(selected.id, { textAlign: align }, true)}
                className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
                  selected.textAlign === align ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
                }`}
                title={`Align ${align}`}
              >
                <Icon className="w-4 h-4" />
              </button>
            )
          })}

          <button
            type="button"
            onClick={() => updateElement(selected.id, { uppercase: !selected.uppercase }, true)}
            className={`px-2 h-8 rounded-md text-[11px] font-bold cursor-pointer ${
              selected.uppercase ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100 text-slate-700'
            }`}
            title="Uppercase"
          >
            aA
          </button>

          <div className="relative">
            <button
              type="button"
              onClick={() => setOpenMenu(openMenu === 'effects' ? null : 'effects')}
              className={`h-8 px-2.5 rounded-md font-semibold cursor-pointer ${
                openMenu === 'effects' ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
              }`}
            >
              Effects
            </button>
            {openMenu === 'effects' && (
              <div className="absolute top-10 left-0 bg-white border border-slate-200 rounded-xl shadow-xl p-3 w-60 z-50 space-y-2.5">
                <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider">Text Effects</div>
                <label className="flex items-center justify-between text-xs font-medium cursor-pointer">
                  <span>Drop Shadow</span>
                  <input
                    type="checkbox"
                    checked={Boolean(selected.textShadow)}
                    onChange={(e) => updateElement(selected.id, { textShadow: e.target.checked }, true)}
                    className="accent-[#7D2AE8]"
                  />
                </label>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Outline</span>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={12}
                      value={selected.textStrokeWidth || 0}
                      onChange={(e) =>
                        updateElement(
                          selected.id,
                          {
                            textStrokeWidth: Number(e.target.value),
                            textStrokeColor: selected.textStrokeColor || '#0E1318',
                          },
                          true
                        )
                      }
                      className="w-11 h-6 px-1 border border-slate-200 rounded text-xs"
                    />
                    <input
                      type="color"
                      value={selected.textStrokeColor || '#0E1318'}
                      onChange={(e) => updateElement(selected.id, { textStrokeColor: e.target.value }, true)}
                      className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
                    />
                  </div>
                </div>
                <div className="flex items-center justify-between text-xs font-medium">
                  <span>Highlight Bg</span>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => updateElement(selected.id, { textBgColor: 'transparent' }, true)}
                      className="text-[10px] px-1.5 py-0.5 rounded bg-slate-100 hover:bg-slate-200 cursor-pointer"
                    >
                      None
                    </button>
                    <input
                      type="color"
                      value={
                        selected.textBgColor && selected.textBgColor !== 'transparent'
                          ? selected.textBgColor
                          : '#00C4CC'
                      }
                      onChange={(e) => updateElement(selected.id, { textBgColor: e.target.value }, true)}
                      className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* SHAPE CONTROLS */}
      {selected.type === 'shape' && (
        <>
          <div className="flex items-center gap-1.5 px-2">
            <span className="text-[11px] font-medium text-slate-500">Radius</span>
            <input
              type="range"
              min={0}
              max={120}
              value={selected.borderRadius || 0}
              onChange={(e) => updateElement(selected.id, { borderRadius: Number(e.target.value) })}
              onMouseUp={() => pushHistory()}
              className="w-20 accent-[#7D2AE8]"
            />
          </div>
          <div className="flex items-center gap-1.5 px-2">
            <span className="text-[11px] font-medium text-slate-500">Border</span>
            <input
              type="number"
              min={0}
              max={40}
              value={selected.strokeWidth || 0}
              onChange={(e) => updateElement(selected.id, { strokeWidth: Number(e.target.value) }, true)}
              className="w-12 h-7 px-1.5 border border-slate-200 rounded text-xs"
            />
            <input
              type="color"
              value={selected.stroke && selected.stroke !== 'transparent' ? selected.stroke : '#000000'}
              onChange={(e) => updateElement(selected.id, { stroke: e.target.value }, true)}
              className="w-6 h-6 rounded border border-slate-200 cursor-pointer"
              title="Border color"
            />
          </div>
        </>
      )}

      {/* IMAGE CONTROLS */}
      {selected.type === 'image' && (
        <>
          <button
            type="button"
            onClick={handleMagicUpscale}
            disabled={upscaling}
            className="h-8 px-3 rounded-md bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white font-semibold flex items-center gap-1.5 hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-50"
            title="Upscale image 2x using OpenCanva Clarity AI"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>{upscaling ? 'Upscaling...' : 'Magic Upscale 2x'}</span>
          </button>

          <button
            type="button"
            onClick={handleRemoveBg}
            disabled={removingBg}
            className="h-8 px-2.5 rounded-md bg-slate-100 hover:bg-[#00C4CC]/15 hover:text-[#008C92] text-slate-700 font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            title="Remove solid/studio background for free (100% local)"
          >
            <Eraser className="w-3.5 h-3.5" />
            <span>{removingBg ? 'Removing...' : 'BG Remover'}</span>
          </button>

          <select
            value={selected.clipMask || 'none'}
            onChange={(e) =>
              updateElement(
                selected.id,
                { clipMask: e.target.value as 'none' | 'circle' | 'arch' | 'hexagon' | 'diamond' },
                true
              )
            }
            className="h-8 px-2 rounded-md border border-slate-200 bg-white text-xs font-medium text-slate-700 cursor-pointer"
            title="Image Frame Mask"
          >
            <option value="none">Frame: None</option>
            <option value="circle">Frame: Circle</option>
            <option value="arch">Frame: Arch</option>
            <option value="hexagon">Frame: Hexagon</option>
            <option value="diamond">Frame: Diamond</option>
          </select>

          <button
            type="button"
            onClick={async () => {
              if (!selected.src) return
              try {
                const colors = await extractPaletteFromImage(selected.src)
                if (colors.length > 0) {
                  localStorage.setItem('pixza_brand_palette_v1', JSON.stringify(colors))
                  toast.success(`Extracted ${colors.length} brand colors: ${colors.slice(0, 3).join(', ')}`)
                }
              } catch {
                toast.error('Could not extract colors from this image')
              }
            }}
            className="h-8 px-2.5 rounded-md hover:bg-slate-100 text-slate-700 font-medium cursor-pointer"
            title="Extract dominant color palette into Brand Kit"
          >
            Extract Palette
          </button>

          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'filters' ? null : 'filters')}
            className={`h-8 px-2.5 rounded-md flex items-center gap-1.5 font-medium cursor-pointer ${
              openMenu === 'filters' ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
            }`}
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Edit & Filters</span>
          </button>

          <button
            type="button"
            onClick={() => updateElement(selected.id, { flipX: !selected.flipX }, true)}
            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
              selected.flipX ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
            }`}
            title="Flip Horizontal"
          >
            <FlipHorizontal className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => updateElement(selected.id, { flipY: !selected.flipY }, true)}
            className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
              selected.flipY ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
            }`}
            title="Flip Vertical"
          >
            <FlipVertical className="w-4 h-4" />
          </button>
        </>
      )}

      {/* COLOR PICKER (for Text, Shape, Path) */}
      {selected.type !== 'image' && (
        <div className="relative">
          <button
            type="button"
            onClick={() => setOpenMenu(openMenu === 'color' ? null : 'color')}
            className="h-8 px-2 rounded-md hover:bg-slate-100 flex items-center gap-1.5 cursor-pointer"
            title="Color"
          >
            <span
              className="w-5 h-5 rounded-md border border-slate-300 shadow-inner"
              style={{ background: activeColor }}
            />
            <span className="font-medium hidden md:inline">Color</span>
          </button>

          {openMenu === 'color' && (
            <div className="absolute top-10 left-0 bg-white border border-slate-200 rounded-xl shadow-xl p-3 w-56 z-50">
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-2">
                Canva Brand Colors
              </div>
              <div className="grid grid-cols-6 gap-1.5 mb-2.5">
                {CANVA_BRAND_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setElementColor(c)}
                    className="w-7 h-7 rounded-md border border-slate-200 hover:scale-110 transition-transform cursor-pointer"
                    style={{ background: c }}
                  />
                ))}
              </div>
              <label className="flex items-center justify-between text-xs font-medium text-slate-600 pt-2 border-t border-slate-100">
                <span>Custom Hex</span>
                <input
                  type="color"
                  value={activeColor.startsWith('#') ? activeColor : '#7D2AE8'}
                  onChange={(e) => setElementColor(e.target.value)}
                  className="w-8 h-6 rounded cursor-pointer"
                />
              </label>
            </div>
          )}
        </div>
      )}

      <div className="h-5 w-px bg-slate-200 mx-0.5" />

      {/* OPACITY */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'opacity' ? null : 'opacity')}
          className="h-8 px-2.5 rounded-md hover:bg-slate-100 font-medium cursor-pointer"
        >
          Opacity {Math.round((selected.opacity ?? 1) * 100)}%
        </button>
        {openMenu === 'opacity' && (
          <div className="absolute top-10 left-0 bg-white border border-slate-200 rounded-xl shadow-xl p-3 w-48 z-50">
            <div className="flex justify-between text-xs font-medium mb-1">
              <span>Transparency</span>
              <span>{Math.round((selected.opacity ?? 1) * 100)}%</span>
            </div>
            <input
              type="range"
              min={5}
              max={100}
              value={Math.round((selected.opacity ?? 1) * 100)}
              onChange={(e) => updateElement(selected.id, { opacity: Number(e.target.value) / 100 })}
              className="w-full accent-[#7D2AE8]"
            />
          </div>
        )}
      </div>

      {/* POSITION & ALIGN */}
      <div className="relative">
        <button
          type="button"
          onClick={() => setOpenMenu(openMenu === 'position' ? null : 'position')}
          className="h-8 px-2.5 rounded-md hover:bg-slate-100 flex items-center gap-1.5 font-medium cursor-pointer"
        >
          <Layers className="w-3.5 h-3.5" />
          <span>Position</span>
        </button>

        {openMenu === 'position' && (
          <div className="absolute top-10 left-0 bg-white border border-slate-200 rounded-xl shadow-xl p-3 w-64 z-50 space-y-3">
            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Layer Order</div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={() => reorderElement(selected.id, 'up')}
                  className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowUpToLine className="w-3.5 h-3.5" /> Forward
                </button>
                <button
                  type="button"
                  onClick={() => reorderElement(selected.id, 'down')}
                  className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium flex items-center justify-center gap-1 cursor-pointer"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" /> Backward
                </button>
                <button
                  type="button"
                  onClick={() => reorderElement(selected.id, 'top')}
                  className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                >
                  Bring to Front
                </button>
                <button
                  type="button"
                  onClick={() => reorderElement(selected.id, 'bottom')}
                  className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-slate-200 text-xs font-medium cursor-pointer"
                >
                  Send to Back
                </button>
              </div>
            </div>

            <div>
              <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1.5">Align to Page</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['left', 'center', 'right', 'top', 'middle', 'bottom'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => alignElement(selected.id, pos)}
                    className="px-2 py-1.5 rounded-md bg-slate-100 hover:bg-[#7D2AE8]/10 hover:text-[#7D2AE8] text-xs font-medium capitalize cursor-pointer"
                  >
                    {pos}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* FILTERS POPOVER */}
      {openMenu === 'filters' && selected.type === 'image' && (
        <div className="absolute top-12 left-48 bg-white border border-slate-200 rounded-xl shadow-xl p-4 w-64 z-50 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-700">Image Adjustments</span>
            <button
              type="button"
              onClick={() =>
                updateElement(
                  selected.id,
                  {
                    filters: { brightness: 100, contrast: 100, saturate: 100, blur: 0, grayscale: 0, sepia: 0 },
                  },
                  true
                )
              }
              className="text-[11px] text-[#7D2AE8] font-semibold hover:underline cursor-pointer"
            >
              Reset
            </button>
          </div>
          {(
            [
              ['Brightness', 'brightness', 50, 150],
              ['Contrast', 'contrast', 50, 150],
              ['Saturation', 'saturate', 0, 200],
              ['Grayscale', 'grayscale', 0, 100],
              ['Blur', 'blur', 0, 10],
            ] as const
          ).map(([label, key, min, max]) => {
            const filters = selected.filters || {
              brightness: 100,
              contrast: 100,
              saturate: 100,
              blur: 0,
              grayscale: 0,
              sepia: 0,
            }
            return (
              <div key={key} className="space-y-1">
                <div className="flex justify-between text-[11px] text-slate-600">
                  <span>{label}</span>
                  <span>{filters[key]}</span>
                </div>
                <input
                  type="range"
                  min={min}
                  max={max}
                  value={filters[key]}
                  onChange={(e) =>
                    updateElement(selected.id, {
                      filters: { ...filters, [key]: Number(e.target.value) },
                    })
                  }
                  className="w-full accent-[#7D2AE8]"
                />
              </div>
            )
          })}
        </div>
      )}

      <div className="flex-1" />

      {/* QUICK ACTIONS: Group/Ungroup, Lock, Duplicate, Delete */}
      {selectedIds.length >= 2 && (
        <button
          type="button"
          onClick={groupSelected}
          className="h-8 px-2 rounded-md bg-[#7D2AE8]/10 text-[#7D2AE8] font-semibold flex items-center gap-1 cursor-pointer"
          title="Group selected elements"
        >
          <Group className="w-3.5 h-3.5" />
          <span>Group</span>
        </button>
      )}
      {selected.groupId && (
        <button
          type="button"
          onClick={ungroupSelected}
          className="h-8 px-2 rounded-md hover:bg-slate-100 text-slate-700 font-semibold flex items-center gap-1 cursor-pointer"
          title="Ungroup elements"
        >
          <Ungroup className="w-3.5 h-3.5" />
          <span>Ungroup</span>
        </button>
      )}

      <button
        type="button"
        onClick={() => updateElement(selected.id, { locked: !selected.locked }, true)}
        className={`w-8 h-8 rounded-md flex items-center justify-center cursor-pointer ${
          selected.locked ? 'bg-amber-100 text-amber-700' : 'hover:bg-slate-100 text-slate-600'
        }`}
        title={selected.locked ? 'Unlock element' : 'Lock element'}
      >
        {selected.locked ? <Lock className="w-4 h-4" /> : <Unlock className="w-4 h-4" />}
      </button>

      <button
        type="button"
        onClick={() => duplicateElement(selected.id)}
        className="w-8 h-8 rounded-md hover:bg-slate-100 text-slate-600 flex items-center justify-center cursor-pointer"
        title="Duplicate (Ctrl+D)"
      >
        <Copy className="w-4 h-4" />
      </button>

      <button
        type="button"
        onClick={() => deleteElement(selected.id)}
        className="w-8 h-8 rounded-md hover:bg-red-50 text-slate-600 hover:text-red-600 flex items-center justify-center cursor-pointer"
        title="Delete (Del)"
      >
        <Trash2 className="w-4 h-4" />
      </button>
    </div>
  )
}
