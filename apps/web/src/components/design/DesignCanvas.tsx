import { Check, MessageSquare, MousePointer2, RotateCw, Trash2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { type DesignElement, useDesignStore } from '@/stores/designStore'

type HandleDir = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w'

interface DesignCanvasProps {
  onCursorMove?: (x: number, y: number) => void
  peerName?: string
  peerColor?: string
}

export function DesignCanvas({ onCursorMove, peerName = 'Designer', peerColor = '#00C4CC' }: DesignCanvasProps) {
  const canvasWidth = useDesignStore((s) => s.canvasWidth)
  const canvasHeight = useDesignStore((s) => s.canvasHeight)
  const pages = useDesignStore((s) => s.pages)
  const activePageId = useDesignStore((s) => s.activePageId)
  const selectedId = useDesignStore((s) => s.selectedId)
  const selectedIds = useDesignStore((s) => s.selectedIds)
  const editingTextId = useDesignStore((s) => s.editingTextId)
  const zoom = useDesignStore((s) => s.zoom)
  const isDrawMode = useDesignStore((s) => s.isDrawMode)
  const drawColor = useDesignStore((s) => s.drawColor)
  const drawStrokeWidth = useDesignStore((s) => s.drawStrokeWidth)
  const isCommentMode = useDesignStore((s) => s.isCommentMode)
  const comments = useDesignStore((s) => s.comments)
  const remoteCursors = useDesignStore((s) => s.remoteCursors)
  const showRulers = useDesignStore((s) => s.showRulers)
  const showGuides = useDesignStore((s) => s.showGuides)

  const setSelectedId = useDesignStore((s) => s.setSelectedId)
  const toggleSelectId = useDesignStore((s) => s.toggleSelectId)
  const setEditingTextId = useDesignStore((s) => s.setEditingTextId)
  const updateElement = useDesignStore((s) => s.updateElement)
  const addElement = useDesignStore((s) => s.addElement)
  const addComment = useDesignStore((s) => s.addComment)
  const toggleResolveComment = useDesignStore((s) => s.toggleResolveComment)
  const deleteComment = useDesignStore((s) => s.deleteComment)
  const pushHistory = useDesignStore((s) => s.pushHistory)

  const artboardRef = useRef<HTMLDivElement | null>(null)
  const [snapGuides, setSnapGuides] = useState<{ x: boolean; y: boolean }>({ x: false, y: false })
  const [draftPath, setDraftPath] = useState<Array<{ x: number; y: number }>>([])
  const [pendingPin, setPendingPin] = useState<{ x: number; y: number } | null>(null)
  const [commentInput, setCommentInput] = useState('')
  const [openCommentId, setOpenCommentId] = useState<string | null>(null)
  const lastCursorSentRef = useRef(0)

  const activePage = pages.find((p) => p.id === activePageId)

  // Drag / Resize / Rotate state in ref for 60fps pointer tracking
  const interactionRef = useRef<{
    mode: 'move' | 'resize' | 'rotate' | 'draw' | null
    elId?: string
    handle?: HandleDir
    startX: number
    startY: number
    origX: number
    origY: number
    origW: number
    origH: number
    origRot: number
    centerX: number
    centerY: number
    moved: boolean
  }>({
    mode: null,
    startX: 0,
    startY: 0,
    origX: 0,
    origY: 0,
    origW: 0,
    origH: 0,
    origRot: 0,
    centerX: 0,
    centerY: 0,
    moved: false,
  })

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const state = interactionRef.current
      if (!state.mode) return

      if (state.mode === 'draw' && artboardRef.current) {
        const rect = artboardRef.current.getBoundingClientRect()
        const px = (e.clientX - rect.left) / zoom
        const py = (e.clientY - rect.top) / zoom
        setDraftPath((prev) => [...prev, { x: px, y: py }])
        return
      }

      if (!state.elId) return
      const dx = (e.clientX - state.startX) / zoom
      const dy = (e.clientY - state.startY) / zoom

      if (!state.moved && (Math.abs(dx) > 2 || Math.abs(dy) > 2)) {
        pushHistory()
        state.moved = true
      }

      if (state.mode === 'move') {
        let nx = Math.round(state.origX + dx)
        let ny = Math.round(state.origY + dy)

        // Smart snap to canvas center
        const elCenterX = nx + state.origW / 2
        const elCenterY = ny + state.origH / 2
        const canvasCenterX = canvasWidth / 2
        const canvasCenterY = canvasHeight / 2
        let snapX = false
        let snapY = false

        if (Math.abs(elCenterX - canvasCenterX) < 12) {
          nx = Math.round(canvasCenterX - state.origW / 2)
          snapX = true
        }
        if (Math.abs(elCenterY - canvasCenterY) < 12) {
          ny = Math.round(canvasCenterY - state.origH / 2)
          snapY = true
        }
        setSnapGuides({ x: snapX, y: snapY })
        updateElement(state.elId, { x: nx, y: ny })
      } else if (state.mode === 'resize' && state.handle) {
        let x = state.origX
        let y = state.origY
        let w = state.origW
        let h = state.origH
        const hDir = state.handle

        if (hDir.includes('e')) w = Math.max(24, Math.round(state.origW + dx))
        if (hDir.includes('s')) h = Math.max(20, Math.round(state.origH + dy))
        if (hDir.includes('w')) {
          const nw = Math.max(24, Math.round(state.origW - dx))
          x = Math.round(state.origX + (state.origW - nw))
          w = nw
        }
        if (hDir.includes('n')) {
          const nh = Math.max(20, Math.round(state.origH - dy))
          y = Math.round(state.origY + (state.origH - nh))
          h = nh
        }
        updateElement(state.elId, { x, y, width: w, height: h })
      } else if (state.mode === 'rotate') {
        const angle = (Math.atan2(e.clientY - state.centerY, e.clientX - state.centerX) * 180) / Math.PI + 90
        const snapped = Math.abs(angle % 45) < 3 ? Math.round(angle / 45) * 45 : Math.round(angle)
        updateElement(state.elId, { rotation: snapped })
      }
    }

    const onPointerUp = () => {
      const state = interactionRef.current
      if (state.mode === 'draw' && draftPath.length > 2) {
        const xs = draftPath.map((p) => p.x)
        const ys = draftPath.map((p) => p.y)
        const minX = Math.min(...xs)
        const minY = Math.min(...ys)
        const maxX = Math.max(...xs)
        const maxY = Math.max(...ys)
        const normPoints = draftPath.map((p) => ({ x: p.x - minX, y: p.y - minY }))
        addElement({
          type: 'path',
          name: 'Freehand Stroke',
          x: minX,
          y: minY,
          width: Math.max(10, maxX - minX),
          height: Math.max(10, maxY - minY),
          rotation: 0,
          opacity: 1,
          stroke: drawColor,
          strokeWidth: drawStrokeWidth,
          points: normPoints,
        })
      }
      setDraftPath([])
      setSnapGuides({ x: false, y: false })
      interactionRef.current.mode = null
    }

    window.addEventListener('pointermove', onPointerMove)
    window.addEventListener('pointerup', onPointerUp)
    return () => {
      window.removeEventListener('pointermove', onPointerMove)
      window.removeEventListener('pointerup', onPointerUp)
    }
  }, [zoom, canvasWidth, canvasHeight, updateElement, pushHistory, draftPath, addElement, drawColor, drawStrokeWidth])

  const startMove = (e: React.PointerEvent, el: DesignElement) => {
    if (isDrawMode || el.locked || editingTextId === el.id) return
    e.stopPropagation()
    if (e.shiftKey) {
      toggleSelectId(el.id)
      return
    }
    setSelectedId(el.id)
    useDesignStore.setState({ selectedIds: [el.id] })
    interactionRef.current = {
      mode: 'move',
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      origRot: el.rotation,
      centerX: 0,
      centerY: 0,
      moved: false,
    }
  }

  const startResize = (e: React.PointerEvent, el: DesignElement, handle: HandleDir) => {
    if (el.locked) return
    e.stopPropagation()
    interactionRef.current = {
      mode: 'resize',
      elId: el.id,
      handle,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      origRot: el.rotation,
      centerX: 0,
      centerY: 0,
      moved: false,
    }
  }

  const startRotate = (e: React.PointerEvent, el: DesignElement) => {
    if (el.locked || !artboardRef.current) return
    e.stopPropagation()
    const rect = artboardRef.current.getBoundingClientRect()
    const cx = rect.left + (el.x + el.width / 2) * zoom
    const cy = rect.top + (el.y + el.height / 2) * zoom
    interactionRef.current = {
      mode: 'rotate',
      elId: el.id,
      startX: e.clientX,
      startY: e.clientY,
      origX: el.x,
      origY: el.y,
      origW: el.width,
      origH: el.height,
      origRot: el.rotation,
      centerX: cx,
      centerY: cy,
      moved: false,
    }
  }

  const handleArtboardPointerDown = (e: React.PointerEvent) => {
    if (isCommentMode && artboardRef.current) {
      e.stopPropagation()
      const rect = artboardRef.current.getBoundingClientRect()
      const px = (e.clientX - rect.left) / zoom
      const py = (e.clientY - rect.top) / zoom
      setPendingPin({ x: px, y: py })
      setCommentInput('')
      return
    }
    if (isDrawMode && artboardRef.current) {
      const rect = artboardRef.current.getBoundingClientRect()
      const px = (e.clientX - rect.left) / zoom
      const py = (e.clientY - rect.top) / zoom
      setDraftPath([{ x: px, y: py }])
      interactionRef.current.mode = 'draw'
      return
    }
    setSelectedId(null)
    setEditingTextId(null)
    setOpenCommentId(null)
  }

  const handleArtboardPointerMove = (e: React.PointerEvent) => {
    if (!onCursorMove || !artboardRef.current) return
    const now = Date.now()
    if (now - lastCursorSentRef.current < 80) return
    lastCursorSentRef.current = now
    const rect = artboardRef.current.getBoundingClientRect()
    const px = (e.clientX - rect.left) / zoom
    const py = (e.clientY - rect.top) / zoom
    onCursorMove(px, py)
  }

  const renderShape = (el: DesignElement) => {
    const fill = el.fill || 'transparent'
    const stroke = el.stroke || 'transparent'
    const sw = el.strokeWidth || 0

    if (el.shapeKind === 'circle') {
      return (
        <div
          className="w-full h-full rounded-full"
          style={{ background: fill, border: sw > 0 ? `${sw}px solid ${stroke}` : undefined }}
        />
      )
    }
    if (el.shapeKind === 'triangle') {
      return (
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="w-full h-full overflow-visible">
          <polygon points="50,2 98,98 2,98" fill={fill} stroke={stroke} strokeWidth={sw} />
        </svg>
      )
    }
    if (el.shapeKind === 'star') {
      return (
        <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
          <polygon
            points="50,4 63,36 98,38 71,60 80,95 50,75 20,95 29,60 2,38 37,36"
            fill={fill}
            stroke={stroke}
            strokeWidth={sw}
          />
        </svg>
      )
    }
    if (el.shapeKind === 'line') {
      return (
        <div className="w-full h-full flex items-center">
          <div className="w-full rounded-full" style={{ height: Math.max(4, sw || 6), background: fill }} />
        </div>
      )
    }
    if (el.shapeKind === 'arrow') {
      return (
        <svg viewBox="0 0 100 40" preserveAspectRatio="none" className="w-full h-full overflow-visible">
          <line x1="0" y1="20" x2="82" y2="20" stroke={fill} strokeWidth="8" strokeLinecap="round" />
          <polygon points="100,20 76,6 76,34" fill={fill} />
        </svg>
      )
    }
    return (
      <div
        className="w-full h-full"
        style={{
          background: fill,
          borderRadius: el.shapeKind === 'pill' ? '9999px' : `${el.borderRadius || 0}px`,
          border: sw > 0 ? `${sw}px solid ${stroke}` : undefined,
        }}
      />
    )
  }

  return (
    <div
      className="flex-1 bg-[#EBECF0] overflow-auto flex items-center justify-center p-12 relative select-none"
      onPointerDown={() => {
        if (!isDrawMode) {
          setSelectedId(null)
          setEditingTextId(null)
        }
      }}
    >
      {/* Scaled Artboard Wrapper */}
      <div
        style={{
          width: canvasWidth * zoom,
          height: canvasHeight * zoom,
        }}
        className="relative shrink-0 shadow-[0_12px_40px_rgba(14,19,24,0.16)]"
      >
        {/* Top & Left Pixel Rulers */}
        {showRulers && (
          <>
            <div className="absolute -top-6 left-0 right-0 h-5 bg-white/95 border border-slate-300 rounded-t flex items-center justify-between px-2 text-[9px] font-mono text-slate-500 pointer-events-none">
              <span>0px</span>
              <span>{Math.round(canvasWidth / 2)}px</span>
              <span>{canvasWidth}px</span>
            </div>
            <div className="absolute top-0 bottom-0 -left-6 w-5 bg-white/95 border border-slate-300 rounded-l flex flex-col items-center justify-between py-2 text-[9px] font-mono text-slate-500 pointer-events-none">
              <span>0</span>
              <span>{Math.round(canvasHeight / 2)}</span>
              <span>{canvasHeight}</span>
            </div>
          </>
        )}

        <div
          ref={artboardRef}
          onPointerDown={handleArtboardPointerDown}
          onPointerMove={handleArtboardPointerMove}
          style={{
            width: canvasWidth,
            height: canvasHeight,
            transform: `scale(${zoom})`,
            transformOrigin: 'top left',
            background: activePage?.background || '#ffffff',
            cursor: isCommentMode ? 'cell' : isDrawMode ? 'crosshair' : 'default',
          }}
          className="relative overflow-hidden"
        >
          {/* Margin / Bleed Safe Guides */}
          {showGuides && (
            <div
              className="absolute inset-12 border-2 border-dashed border-[#00C4CC]/70 pointer-events-none z-40"
              style={{ boxShadow: 'inset 0 0 0 1px rgba(125,42,232,0.25)' }}
            />
          )}
          {/* Smart Center Snap Guides */}
          {snapGuides.x && (
            <div className="absolute top-0 bottom-0 left-1/2 w-[2px] -translate-x-1/2 bg-[#7D2AE8] z-50 pointer-events-none" />
          )}
          {snapGuides.y && (
            <div className="absolute left-0 right-0 top-1/2 h-[2px] -translate-y-1/2 bg-[#7D2AE8] z-50 pointer-events-none" />
          )}

          {/* Render Page Elements */}
          {activePage?.elements.map((el) => {
            if (el.hidden) return null
            const isSelected = selectedId === el.id || selectedIds.includes(el.id)
            const isEditing = editingTextId === el.id

            return (
              <div
                key={el.id}
                onPointerDown={(e) => startMove(e, el)}
                onDoubleClick={(e) => {
                  if (el.type === 'text' && !el.locked) {
                    e.stopPropagation()
                    setEditingTextId(el.id)
                  }
                }}
                style={{
                  position: 'absolute',
                  left: el.x,
                  top: el.y,
                  width: el.width,
                  height: el.height,
                  transform: `rotate(${el.rotation || 0}deg)`,
                  opacity: el.opacity ?? 1,
                  cursor: el.locked ? 'not-allowed' : isEditing ? 'text' : 'move',
                }}
                className="group"
              >
                {/* ELEMENT CONTENT */}
                {el.type === 'shape' && renderShape(el)}

                {el.type === 'image' && el.src && (
                  <img
                    src={el.src}
                    alt={el.name}
                    draggable={false}
                    className="w-full h-full object-cover pointer-events-none"
                    style={{
                      borderRadius: `${el.borderRadius || 0}px`,
                      clipPath:
                        el.clipMask === 'circle'
                          ? 'circle(50% at 50% 50%)'
                          : el.clipMask === 'arch'
                            ? 'inset(0 0 0 0 round 999px 999px 0 0)'
                            : el.clipMask === 'diamond'
                              ? 'polygon(50% 0%, 100% 50%, 50% 100%, 0% 50%)'
                              : el.clipMask === 'hexagon'
                                ? 'polygon(50% 0%, 100% 25%, 100% 75%, 50% 100%, 0% 75%, 0% 25%)'
                                : undefined,
                      transform: `scale(${el.flipX ? -1 : 1}, ${el.flipY ? -1 : 1})`,
                      filter: el.filters
                        ? `brightness(${el.filters.brightness}%) contrast(${el.filters.contrast}%) saturate(${el.filters.saturate}%) blur(${el.filters.blur}px) grayscale(${el.filters.grayscale}%) sepia(${el.filters.sepia}%)`
                        : undefined,
                    }}
                  />
                )}

                {el.type === 'text' &&
                  (isEditing ? (
                    <textarea
                      autoFocus
                      value={el.text || ''}
                      onChange={(e) => updateElement(el.id, { text: e.target.value })}
                      onBlur={() => setEditingTextId(null)}
                      onPointerDown={(e) => e.stopPropagation()}
                      style={{
                        fontSize: el.fontSize,
                        fontFamily: el.fontFamily,
                        fontWeight: el.fontWeight,
                        fontStyle: el.fontStyle,
                        textDecoration: el.textDecoration,
                        textAlign: el.textAlign,
                        color: el.color,
                        letterSpacing: el.letterSpacing,
                        lineHeight: el.lineHeight,
                      }}
                      className="w-full h-full bg-transparent resize-none focus:outline-none overflow-hidden"
                    />
                  ) : (
                    <div
                      style={{
                        fontSize: el.fontSize,
                        fontFamily: el.fontFamily,
                        fontWeight: el.fontWeight,
                        fontStyle: el.fontStyle,
                        textDecoration: el.textDecoration,
                        textAlign: el.textAlign,
                        color: el.color,
                        letterSpacing: el.letterSpacing,
                        lineHeight: el.lineHeight,
                        textTransform: el.uppercase ? 'uppercase' : 'none',
                        textShadow: el.textShadow ? '0 4px 12px rgba(0,0,0,0.45)' : undefined,
                        WebkitTextStroke:
                          el.textStrokeWidth && el.textStrokeWidth > 0 && el.textStrokeColor
                            ? `${el.textStrokeWidth}px ${el.textStrokeColor}`
                            : undefined,
                        backgroundColor:
                          el.textBgColor && el.textBgColor !== 'transparent' ? el.textBgColor : undefined,
                        borderRadius: el.textBgColor && el.textBgColor !== 'transparent' ? '14px' : undefined,
                        padding: el.textBgColor && el.textBgColor !== 'transparent' ? '8px 12px' : undefined,
                        whiteSpace: 'pre-wrap',
                        wordBreak: 'break-word',
                      }}
                      className="w-full h-full pointer-events-none"
                    >
                      {el.text}
                    </div>
                  ))}

                {el.type === 'path' && el.points && el.points.length > 1 && (
                  <svg
                    viewBox={`0 0 ${el.width} ${el.height}`}
                    className="w-full h-full overflow-visible pointer-events-none"
                  >
                    <polyline
                      fill="none"
                      stroke={el.stroke || '#7D2AE8'}
                      strokeWidth={el.strokeWidth || 6}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      points={el.points.map((p) => `${p.x},${p.y}`).join(' ')}
                    />
                  </svg>
                )}

                {/* HOVER OUTLINE */}
                {!isSelected && !isDrawMode && (
                  <div className="absolute inset-0 border-2 border-[#00C4CC] opacity-0 group-hover:opacity-60 pointer-events-none" />
                )}

                {/* SELECTION HANDLES */}
                {isSelected && !isEditing && (
                  <div
                    className="absolute inset-0 border-2 border-[#7D2AE8] pointer-events-none"
                    style={{ boxShadow: '0 0 0 1px rgba(255,255,255,0.8)' }}
                  >
                    {(['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'] as HandleDir[]).map((dir) => {
                      const posStyle: Record<HandleDir, string> = {
                        nw: '-top-2 -left-2 cursor-nwse-resize',
                        n: '-top-2 left-1/2 -translate-x-1/2 cursor-ns-resize',
                        ne: '-top-2 -right-2 cursor-nesw-resize',
                        e: 'top-1/2 -right-2 -translate-y-1/2 cursor-ew-resize',
                        se: '-bottom-2 -right-2 cursor-nwse-resize',
                        s: '-bottom-2 left-1/2 -translate-x-1/2 cursor-ns-resize',
                        sw: '-bottom-2 -left-2 cursor-nesw-resize',
                        w: 'top-1/2 -left-2 -translate-y-1/2 cursor-ew-resize',
                      }
                      const isEdge = dir === 'n' || dir === 's' || dir === 'e' || dir === 'w'
                      return (
                        <div
                          key={dir}
                          onPointerDown={(e) => startResize(e, el, dir)}
                          className={`pointer-events-auto absolute bg-white border-2 border-[#7D2AE8] shadow ${
                            isEdge && (dir === 'n' || dir === 's')
                              ? 'w-7 h-2.5 rounded-full'
                              : isEdge
                                ? 'w-2.5 h-7 rounded-full'
                                : 'w-4 h-4 rounded-full'
                          } ${posStyle[dir]}`}
                        />
                      )
                    })}

                    {/* Rotation Handle */}
                    <button
                      type="button"
                      onPointerDown={(e) => startRotate(e, el)}
                      className="pointer-events-auto absolute -bottom-11 left-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-white border border-slate-300 shadow-md flex items-center justify-center text-slate-700 hover:text-[#7D2AE8] cursor-grab"
                      title="Rotate"
                    >
                      <RotateCw className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </div>
            )
          })}

          {/* Live Freehand Drawing Preview */}
          {draftPath.length > 1 && (
            <svg className="absolute inset-0 w-full h-full pointer-events-none z-50">
              <polyline
                fill="none"
                stroke={drawColor}
                strokeWidth={drawStrokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
                points={draftPath.map((p) => `${p.x},${p.y}`).join(' ')}
              />
            </svg>
          )}

          {/* Pinned Canvas Comments */}
          {comments
            .filter((c) => c.pageId === activePageId)
            .map((c, idx) => (
              <div
                key={c.id}
                style={{ left: c.x, top: c.y }}
                className="absolute z-50 -translate-x-1/2 -translate-y-1/2"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <button
                  type="button"
                  onClick={() => setOpenCommentId(openCommentId === c.id ? null : c.id)}
                  style={{ background: c.resolved ? '#10B981' : c.color }}
                  className="w-9 h-9 rounded-full text-white font-bold text-xs shadow-lg border-2 border-white flex items-center justify-center cursor-pointer hover:scale-110 transition-transform"
                  title={`${c.author}: ${c.text}`}
                >
                  {c.resolved ? <Check className="w-4 h-4" /> : idx + 1}
                </button>
                {openCommentId === c.id && (
                  <div className="mt-2 w-64 bg-white rounded-xl shadow-2xl border border-slate-200 p-3 text-slate-900">
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-[11px] font-bold" style={{ color: c.color }}>
                        {c.author}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => toggleResolveComment(c.id)}
                          className="p-1 rounded hover:bg-emerald-50 text-emerald-600 cursor-pointer"
                          title={c.resolved ? 'Reopen' : 'Resolve'}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteComment(c.id)}
                          className="p-1 rounded hover:bg-red-50 text-red-500 cursor-pointer"
                          title="Delete comment"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className={`text-xs ${c.resolved ? 'line-through text-slate-400' : 'text-slate-700'}`}>
                      {c.text}
                    </p>
                  </div>
                )}
              </div>
            ))}

          {/* Pending Comment Input Box */}
          {pendingPin && (
            <div
              style={{ left: pendingPin.x, top: pendingPin.y }}
              className="absolute z-50 bg-white rounded-xl shadow-2xl border border-[#7D2AE8] p-3 w-64 text-slate-900"
              onPointerDown={(e) => e.stopPropagation()}
            >
              <div className="flex items-center gap-1.5 text-xs font-bold text-[#7D2AE8] mb-2">
                <MessageSquare className="w-3.5 h-3.5" /> Add Comment
              </div>
              <textarea
                autoFocus
                rows={2}
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                placeholder="Leave feedback..."
                className="w-full border border-slate-200 rounded-lg p-2 text-xs focus:outline-none focus:ring-2 focus:ring-[#7D2AE8]/30 mb-2"
              />
              <div className="flex justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setPendingPin(null)}
                  className="px-2.5 py-1 rounded-lg text-xs text-slate-500 hover:bg-slate-100 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (commentInput.trim()) {
                      addComment(pendingPin.x, pendingPin.y, commentInput.trim(), peerName, peerColor)
                    }
                    setPendingPin(null)
                  }}
                  className="px-3 py-1 rounded-lg text-xs font-bold bg-[#7D2AE8] text-white cursor-pointer"
                >
                  Post
                </button>
              </div>
            </div>
          )}

          {/* Remote Collaborator Live Cursors */}
          {remoteCursors.map((cursor) => (
            <div
              key={cursor.peerId}
              style={{ left: cursor.x, top: cursor.y }}
              className="absolute z-50 pointer-events-none transition-all duration-75"
            >
              <MousePointer2 className="w-5 h-5 drop-shadow" style={{ color: cursor.color, fill: cursor.color }} />
              <span
                className="ml-3 -mt-1 inline-block px-2 py-0.5 rounded-full text-[11px] font-bold text-white shadow"
                style={{ background: cursor.color }}
              >
                {cursor.name}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
