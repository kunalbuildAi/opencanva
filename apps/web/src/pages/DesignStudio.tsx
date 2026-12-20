import {
  Aperture,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Copy,
  Download,
  FileCode2,
  FileImage,
  FileText,
  FolderOpen,
  Grid,
  Home,
  Maximize2,
  MessageSquare,
  Play,
  Plus,
  Redo2,
  Ruler,
  Save,
  Share2,
  StickyNote,
  Trash2,
  Undo2,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { toast } from 'sonner'
import { DesignCanvas } from '@/components/design/DesignCanvas'
import { DesignSidebar } from '@/components/design/DesignSidebar'
import { DesignToolbar } from '@/components/design/DesignToolbar'
import { SocialSchedulerModal } from '@/components/design/SocialSchedulerModal'
import { CollabSession, createPeerIdentity } from '@/lib/collabSync'
import { exportPageAsImage, exportPageAsSvg, exportPagesAsPdf, renderPageToDataUrl } from '@/lib/designExport'
import { CANVAS_PRESETS, useDesignStore } from '@/stores/designStore'

export default function DesignStudio() {
  const title = useDesignStore((s) => s.title)
  const canvasWidth = useDesignStore((s) => s.canvasWidth)
  const canvasHeight = useDesignStore((s) => s.canvasHeight)
  const pages = useDesignStore((s) => s.pages)
  const activePageId = useDesignStore((s) => s.activePageId)
  const selectedId = useDesignStore((s) => s.selectedId)
  const editingTextId = useDesignStore((s) => s.editingTextId)
  const zoom = useDesignStore((s) => s.zoom)
  const past = useDesignStore((s) => s.past)
  const future = useDesignStore((s) => s.future)
  const isCommentMode = useDesignStore((s) => s.isCommentMode)
  const comments = useDesignStore((s) => s.comments)
  const remoteCursors = useDesignStore((s) => s.remoteCursors)
  const collabRoomId = useDesignStore((s) => s.collabRoomId)
  const savedProjects = useDesignStore((s) => s.savedProjects)
  const showRulers = useDesignStore((s) => s.showRulers)
  const showGuides = useDesignStore((s) => s.showGuides)
  const gridView = useDesignStore((s) => s.gridView)
  const lastSavedAt = useDesignStore((s) => s.lastSavedAt)

  const setTitle = useDesignStore((s) => s.setTitle)
  const setCanvasSize = useDesignStore((s) => s.setCanvasSize)
  const setZoom = useDesignStore((s) => s.setZoom)
  const addElement = useDesignStore((s) => s.addElement)
  const saveCurrentProject = useDesignStore((s) => s.saveCurrentProject)
  const loadSavedProject = useDesignStore((s) => s.loadSavedProject)
  const createNewProject = useDesignStore((s) => s.createNewProject)
  const deleteSavedProject = useDesignStore((s) => s.deleteSavedProject)
  const setPageNotes = useDesignStore((s) => s.setPageNotes)
  const toggleRulers = useDesignStore((s) => s.toggleRulers)
  const toggleGuides = useDesignStore((s) => s.toggleGuides)
  const toggleGridView = useDesignStore((s) => s.toggleGridView)
  const setCommentMode = useDesignStore((s) => s.setCommentMode)
  const setRemoteCursors = useDesignStore((s) => s.setRemoteCursors)
  const setCollabRoomId = useDesignStore((s) => s.setCollabRoomId)
  const applyRemoteState = useDesignStore((s) => s.applyRemoteState)
  const addPage = useDesignStore((s) => s.addPage)
  const duplicatePage = useDesignStore((s) => s.duplicatePage)
  const deletePage = useDesignStore((s) => s.deletePage)
  const setActivePage = useDesignStore((s) => s.setActivePage)
  const deleteElement = useDesignStore((s) => s.deleteElement)
  const duplicateElement = useDesignStore((s) => s.duplicateElement)
  const copySelected = useDesignStore((s) => s.copySelected)
  const pasteClipboard = useDesignStore((s) => s.pasteClipboard)
  const updateElement = useDesignStore((s) => s.updateElement)
  const undo = useDesignStore((s) => s.undo)
  const redo = useDesignStore((s) => s.redo)

  const [showResizeModal, setShowResizeModal] = useState(false)
  const [showExportModal, setShowExportModal] = useState(false)
  const [showSchedulerModal, setShowSchedulerModal] = useState(false)
  const [showCollabModal, setShowCollabModal] = useState(false)
  const [showProjectsModal, setShowProjectsModal] = useState(false)
  const [showNotesDrawer, setShowNotesDrawer] = useState(false)
  const [showFileMenu, setShowFileMenu] = useState(false)
  const [presentSlides, setPresentSlides] = useState<string[] | null>(null)
  const [presentIndex, setPresentIndex] = useState(0)
  const [roomInput, setRoomInput] = useState('')
  const [exporting, setExporting] = useState(false)

  const handleStartPresent = async () => {
    try {
      const urls = await Promise.all(
        pages.map((p) => renderPageToDataUrl(p, canvasWidth, canvasHeight, 'png'))
      )
      setPresentSlides(urls)
      setPresentIndex(Math.max(0, pages.findIndex((p) => p.id === activePageId)))
    } catch {
      toast.error('Could not start presentation')
    }
  }

  useEffect(() => {
    if (!presentSlides) return
    const onPresentKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setPresentSlides(null)
      else if (e.key === 'ArrowRight' || e.key === ' ') {
        setPresentIndex((i) => Math.min(presentSlides.length - 1, i + 1))
      } else if (e.key === 'ArrowLeft') {
        setPresentIndex((i) => Math.max(0, i - 1))
      }
    }
    window.addEventListener('keydown', onPresentKey)
    return () => window.removeEventListener('keydown', onPresentKey)
  }, [presentSlides])

  // Import image sent from AI Studio or Flow Canvas
  useEffect(() => {
    const pending =
      localStorage.getItem('opencanva_pending_design_image') ||
      localStorage.getItem('pixza_pending_design_image')
    if (pending) {
      localStorage.removeItem('opencanva_pending_design_image')
      localStorage.removeItem('pixza_pending_design_image')
      try {
        const parsed = JSON.parse(pending) as { url: string; prompt?: string }
        if (parsed.url) {
          addElement({
            type: 'image',
            name: parsed.prompt ? parsed.prompt.slice(0, 22) : 'AI Studio Art',
            src: parsed.url,
            x: Math.round((canvasWidth - 680) / 2),
            y: Math.round((canvasHeight - 680) / 2),
            width: 680,
            height: 680,
            rotation: 0,
            opacity: 1,
          })
          toast.success('AI image imported onto your Canva artboard!')
        }
      } catch {
        // Ignore malformed payload
      }
    }
  }, [addElement, canvasWidth, canvasHeight])

  // Auto-save active project every 2s after edits
  useEffect(() => {
    const timer = window.setTimeout(() => {
      saveCurrentProject()
    }, 1800)
    return () => window.clearTimeout(timer)
  }, [pages, title, canvasWidth, canvasHeight, saveCurrentProject])

  const [searchParams, setSearchParams] = useSearchParams()
  const peerIdentity = useMemo(() => createPeerIdentity(), [])
  const collabRef = useRef<CollabSession | null>(null)
  const isApplyingRemoteRef = useRef(false)

  // Auto-join room from URL ?room=xxx
  useEffect(() => {
    const urlRoom = searchParams.get('room')
    if (urlRoom && urlRoom !== collabRoomId) {
      setCollabRoomId(urlRoom)
    }
  }, [searchParams, collabRoomId, setCollabRoomId])

  // Manage active collaboration session
  useEffect(() => {
    if (!collabRoomId) {
      collabRef.current?.stop()
      collabRef.current = null
      setRemoteCursors([])
      return
    }

    const session = new CollabSession(collabRoomId, peerIdentity.name, peerIdentity.color, {
      onRemoteState: (payload) => {
        isApplyingRemoteRef.current = true
        applyRemoteState(payload)
        setTimeout(() => {
          isApplyingRemoteRef.current = false
        }, 50)
      },
      onCursors: (cursors) => setRemoteCursors(cursors),
    })
    session.start()
    collabRef.current = session
    return () => {
      session.stop()
      collabRef.current = null
    }
  }, [collabRoomId, peerIdentity, applyRemoteState, setRemoteCursors])

  // Broadcast local edits to room peers
  useEffect(() => {
    if (!collabRef.current || isApplyingRemoteRef.current) return
    const t = window.setTimeout(() => {
      collabRef.current?.pushState({ pages, comments, title, canvasWidth, canvasHeight })
    }, 180)
    return () => window.clearTimeout(t)
  }, [pages, comments, title, canvasWidth, canvasHeight])

  const activePage = pages.find((p) => p.id === activePageId)

  // Global keyboard shortcuts for Canva editor
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return
      }
      if (editingTextId) return

      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key.toLowerCase() === 'z') {
        e.preventDefault()
        if (e.shiftKey) redo()
        else undo()
      } else if (mod && e.key.toLowerCase() === 'y') {
        e.preventDefault()
        redo()
      } else if (mod && e.key.toLowerCase() === 'd' && selectedId) {
        e.preventDefault()
        duplicateElement(selectedId)
      } else if (mod && e.key.toLowerCase() === 'c' && selectedId) {
        e.preventDefault()
        copySelected()
        toast.success('Copied element')
      } else if (mod && e.key.toLowerCase() === 'v') {
        e.preventDefault()
        pasteClipboard()
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        e.preventDefault()
        deleteElement(selectedId)
      } else if (selectedId && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault()
        const el = activePage?.elements.find((x) => x.id === selectedId)
        if (!el || el.locked) return
        const step = e.shiftKey ? 10 : 2
        if (e.key === 'ArrowUp') updateElement(selectedId, { y: el.y - step })
        if (e.key === 'ArrowDown') updateElement(selectedId, { y: el.y + step })
        if (e.key === 'ArrowLeft') updateElement(selectedId, { x: el.x - step })
        if (e.key === 'ArrowRight') updateElement(selectedId, { x: el.x + step })
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [
    selectedId,
    editingTextId,
    activePage,
    undo,
    redo,
    duplicateElement,
    copySelected,
    pasteClipboard,
    deleteElement,
    updateElement,
  ])

  const handleExport = async (format: 'png' | 'jpeg' | 'svg' | 'pdf') => {
    if (!activePage || exporting) return
    setExporting(true)
    try {
      if (format === 'svg') {
        exportPageAsSvg(activePage, canvasWidth, canvasHeight, title)
      } else if (format === 'pdf') {
        await exportPagesAsPdf(pages, canvasWidth, canvasHeight, title)
      } else {
        await exportPageAsImage(activePage, canvasWidth, canvasHeight, title, format)
      }
      toast.success(`Exported ${title}.${format}`)
      setShowExportModal(false)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Export failed')
    } finally {
      setExporting(false)
    }
  }

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden bg-[#EBECF0]">
      {/* Canva Signature Gradient Top Header */}
      <header
        className="h-14 px-3 flex items-center justify-between gap-2 text-white shrink-0 z-40 shadow-sm"
        style={{ background: 'linear-gradient(90deg, #00C4CC 0%, #5A32FA 52%, #7D2AE8 100%)' }}
      >
        <div className="flex items-center gap-2 shrink-0">
          <Link to="/" className="flex items-center gap-2 group shrink-0">
            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-sm">
              <Aperture className="w-4 h-4 text-white stroke-[2.2]" />
            </div>
            <span className="font-extrabold text-sm tracking-tight font-display">OPENCANVA</span>
          </Link>

          {/* Home / Studio / Flow / Design Switcher */}
          <div className="hidden md:flex items-center p-0.5 rounded-full bg-black/20 border border-white/15 whitespace-nowrap">
            <Link
              to="/"
              className="px-2 py-0.5 rounded-full text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Canva Home Screen"
            >
              <Home className="w-3 h-3" /> Home
            </Link>
            <Link
              to="/studio"
              className="px-2 py-0.5 rounded-full text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 transition-all"
            >
              AI Studio
            </Link>
            <Link
              to="/flow"
              className="px-2 py-0.5 rounded-full text-xs font-medium text-white/80 hover:text-white hover:bg-white/10 transition-all"
            >
              Flow
            </Link>
            <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-white text-[#7D2AE8] shadow-sm">
              Design
            </span>
          </div>

          {/* File / View Menu */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowFileMenu(!showFileMenu)}
              className="hidden sm:flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
            >
              <span>File</span>
            </button>
            {showFileMenu && (
              <div className="absolute top-10 left-0 bg-white text-slate-800 rounded-xl shadow-2xl border border-slate-200 p-2 w-56 z-50 space-y-1 text-xs">
                <div className="px-2.5 py-1.5 text-[11px] text-emerald-600 font-semibold border-b border-slate-100">
                  {lastSavedAt ? '✓ All changes saved' : 'Auto-save active'}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    toggleRulers()
                    setShowFileMenu(false)
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between cursor-pointer font-medium"
                >
                  <span className="flex items-center gap-2"><Ruler className="w-3.5 h-3.5" /> Show Rulers</span>
                  <span>{showRulers ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    toggleGuides()
                    setShowFileMenu(false)
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center justify-between cursor-pointer font-medium"
                >
                  <span>Margin / Bleed Guides</span>
                  <span>{showGuides ? '✓' : ''}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowProjectsModal(true)
                    setShowFileMenu(false)
                  }}
                  className="w-full px-2.5 py-2 rounded-lg hover:bg-slate-100 flex items-center gap-2 cursor-pointer font-medium"
                >
                  <FolderOpen className="w-3.5 h-3.5" /> Open / Manage Projects
                </button>
              </div>
            )}
          </div>

          {/* Projects Button */}
          <button
            type="button"
            onClick={() => setShowProjectsModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
            title="Saved Projects & New Design"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            <span>Projects</span>
          </button>

          {/* Resize Button */}
          <button
            type="button"
            onClick={() => setShowResizeModal(true)}
            className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-xs font-semibold transition-colors cursor-pointer"
            title="Resize Canvas"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            <span>
              {canvasWidth}×{canvasHeight}
            </span>
          </button>

          {/* Undo / Redo */}
          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={undo}
              disabled={past.length === 0}
              className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center disabled:opacity-40 cursor-pointer"
              title="Undo (Ctrl+Z)"
            >
              <Undo2 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={redo}
              disabled={future.length === 0}
              className="w-8 h-8 rounded-lg hover:bg-white/15 flex items-center justify-center disabled:opacity-40 cursor-pointer"
              title="Redo (Ctrl+Y)"
            >
              <Redo2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Center Document Title */}
        <div className="hidden lg:flex items-center min-w-0">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="bg-transparent hover:bg-white/10 focus:bg-white/20 px-2.5 py-1 rounded-lg text-sm font-semibold text-center text-white focus:outline-none transition-colors w-36 xl:w-48"
            placeholder="Untitled Design"
          />
        </div>

        {/* Right Collab, Comment, Schedule & Export */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setCommentMode(!isCommentMode)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              isCommentMode
                ? 'bg-amber-400 text-[#0E1318] shadow'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title="Drop Comment Pin on Canvas"
          >
            <MessageSquare className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Comment</span>
          </button>

          <button
            type="button"
            onClick={() => setShowCollabModal(true)}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
              collabRoomId
                ? 'bg-emerald-400 text-[#0E1318] shadow'
                : 'bg-white/15 hover:bg-white/25 text-white'
            }`}
            title="Real-time Multiplayer Collaboration"
          >
            <Users className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {collabRoomId ? `Live (${remoteCursors.length + 1})` : 'Collaborate'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleStartPresent}
            className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-all"
            title="Present Fullscreen Slideshow"
          >
            <Play className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Present</span>
          </button>

          <button
            type="button"
            onClick={() => setShowSchedulerModal(true)}
            className="px-2.5 py-1.5 rounded-lg bg-white/15 hover:bg-white/25 text-white font-semibold text-xs flex items-center gap-1.5 cursor-pointer transition-all"
            title="Schedule Social Post"
          >
            <Calendar className="w-3.5 h-3.5" />
            <span className="hidden md:inline">Schedule</span>
          </button>

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-white text-[#0E1318] hover:bg-white/95 font-bold text-xs flex items-center gap-1.5 shadow-sm cursor-pointer transition-all"
          >
            <Share2 className="w-3.5 h-3.5 text-[#7D2AE8]" />
            <span>Export</span>
          </button>
        </div>
      </header>

      {/* Main Editor Body */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        <DesignSidebar />

        <div className="flex-1 flex flex-col min-w-0">
          <DesignToolbar />
          {gridView ? (
            <div className="flex-1 bg-[#EBECF0] overflow-y-auto p-8">
              <div className="max-w-5xl mx-auto">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="text-sm font-extrabold text-slate-800">All Pages ({pages.length})</h3>
                  <button
                    type="button"
                    onClick={toggleGridView}
                    className="px-3 py-1.5 rounded-lg bg-[#7D2AE8] text-white text-xs font-bold cursor-pointer"
                  >
                    Back to Editor
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
                  {pages.map((p, idx) => (
                    <div
                      key={p.id}
                      onClick={() => {
                        setActivePage(p.id)
                        toggleGridView()
                      }}
                      className={`rounded-2xl overflow-hidden bg-white border-2 cursor-pointer shadow-sm hover:shadow-md transition-all ${
                        p.id === activePageId ? 'border-[#7D2AE8]' : 'border-slate-200'
                      }`}
                    >
                      <div
                        className="h-36 w-full p-3 flex items-end justify-between"
                        style={{ background: p.background }}
                      >
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded bg-black/50 text-white">
                          {p.elements.length} layers
                        </span>
                      </div>
                      <div className="px-3 py-2 flex items-center justify-between text-xs font-bold text-slate-700">
                        <span>Page {idx + 1}</span>
                        <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                          <button
                            type="button"
                            onClick={() => duplicatePage(p.id)}
                            className="p-1 hover:text-[#00C4CC] cursor-pointer"
                            title="Duplicate"
                          >
                            <Copy className="w-3.5 h-3.5" />
                          </button>
                          {pages.length > 1 && (
                            <button
                              type="button"
                              onClick={() => deletePage(p.id)}
                              className="p-1 hover:text-red-500 cursor-pointer"
                              title="Delete"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={addPage}
                    className="h-44 rounded-2xl border-2 border-dashed border-slate-300 hover:border-[#7D2AE8] bg-white/50 flex flex-col items-center justify-center gap-2 text-xs font-bold text-slate-600 hover:text-[#7D2AE8] cursor-pointer"
                  >
                    <Plus className="w-5 h-5" /> Add Page
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <DesignCanvas
              peerName={peerIdentity.name}
              peerColor={peerIdentity.color}
              onCursorMove={(x, y) => collabRef.current?.broadcastCursor(x, y)}
            />
          )}

          {/* Speaker Notes Drawer */}
          {showNotesDrawer && activePage && (
            <div className="bg-white border-t border-slate-200 px-4 py-3 shrink-0">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <StickyNote className="w-3.5 h-3.5 text-[#7D2AE8]" /> Speaker Notes ({activePage.name})
                </span>
                <button
                  type="button"
                  onClick={() => setShowNotesDrawer(false)}
                  className="text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  Close
                </button>
              </div>
              <textarea
                rows={2}
                value={activePage.notes || ''}
                onChange={(e) => setPageNotes(e.target.value)}
                placeholder="Write presenter notes for this slide..."
                className="w-full rounded-xl border border-slate-200 p-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-[#7D2AE8]/30"
              />
            </div>
          )}

          {/* Bottom Canva Multi-Page & Zoom Bar */}
          <footer className="h-11 bg-white border-t border-slate-200 px-4 flex items-center justify-between text-xs text-slate-700 shrink-0 select-none">
            <div className="flex items-center gap-2 overflow-x-auto">
              {pages.map((p, idx) => (
                <div
                  key={p.id}
                  onClick={() => setActivePage(p.id)}
                  className={`px-2.5 py-1 rounded-md flex items-center gap-2 cursor-pointer border transition-all ${
                    p.id === activePageId
                      ? 'bg-[#7D2AE8]/10 border-[#7D2AE8] text-[#7D2AE8] font-bold'
                      : 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                  }`}
                >
                  <span>Page {idx + 1}</span>
                  {p.id === activePageId && (
                    <span className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          duplicatePage(p.id)
                        }}
                        className="hover:text-[#00C4CC] cursor-pointer"
                        title="Duplicate Page"
                      >
                        <Copy className="w-3 h-3" />
                      </button>
                      {pages.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            deletePage(p.id)
                          }}
                          className="hover:text-red-600 cursor-pointer"
                          title="Delete Page"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </span>
                  )}
                </div>
              ))}
              <button
                type="button"
                onClick={addPage}
                className="px-2.5 py-1 rounded-md bg-slate-100 hover:bg-slate-200 font-semibold flex items-center gap-1 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> Add Page
              </button>
            </div>

            {/* Zoom, Notes & Grid View Controls */}
            <div className="flex items-center gap-2 shrink-0 ml-4">
              <button
                type="button"
                onClick={() => setShowNotesDrawer(!showNotesDrawer)}
                className={`px-2 py-1 rounded-md flex items-center gap-1 font-semibold cursor-pointer ${
                  showNotesDrawer ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
                }`}
                title="Speaker Notes"
              >
                <StickyNote className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Notes</span>
              </button>
              <button
                type="button"
                onClick={toggleGridView}
                className={`px-2 py-1 rounded-md flex items-center gap-1 font-semibold cursor-pointer ${
                  gridView ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]' : 'hover:bg-slate-100'
                }`}
                title="Grid View (All Pages)"
              >
                <Grid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Grid</span>
              </button>
              <div className="h-4 w-px bg-slate-200 mx-0.5" />
              <button
                type="button"
                onClick={() => setZoom(Math.min(0.85, Math.max(0.25, Math.min(580 / canvasWidth, 520 / canvasHeight))))}
                className="px-2 py-1 rounded hover:bg-slate-100 text-[11px] font-semibold cursor-pointer"
                title="Fit to screen"
              >
                Fit
              </button>
              <button
                type="button"
                onClick={() => setZoom(zoom - 0.1)}
                className="w-6 h-6 rounded hover:bg-slate-100 font-bold cursor-pointer"
              >
                −
              </button>
              <input
                type="range"
                min={15}
                max={150}
                value={Math.round(zoom * 100)}
                onChange={(e) => setZoom(Number(e.target.value) / 100)}
                className="w-24 accent-[#7D2AE8]"
              />
              <button
                type="button"
                onClick={() => setZoom(zoom + 0.1)}
                className="w-6 h-6 rounded hover:bg-slate-100 font-bold cursor-pointer"
              >
                +
              </button>
              <span className="w-10 text-right font-semibold tabular-nums">{Math.round(zoom * 100)}%</span>
            </div>
          </footer>
        </div>
      </div>

      {/* RESIZE MODAL */}
      {showResizeModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 text-slate-900">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-extrabold">Magic Resize</h3>
              <button
                type="button"
                onClick={() => setShowResizeModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2">
              {CANVAS_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => {
                    setCanvasSize(preset.width, preset.height)
                    setShowResizeModal(false)
                    toast.success(`Resized to ${preset.name}`)
                  }}
                  className="w-full p-3 rounded-xl border border-slate-200 hover:border-[#7D2AE8] hover:bg-[#7D2AE8]/5 flex items-center justify-between text-left cursor-pointer"
                >
                  <div>
                    <div className="text-sm font-bold">{preset.name}</div>
                    <div className="text-xs text-slate-500">{preset.category}</div>
                  </div>
                  <span className="text-xs font-mono font-semibold text-[#7D2AE8]">
                    {preset.width}×{preset.height}
                  </span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* EXPORT MODAL */}
      {showExportModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-sm p-6 text-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Download Design</h3>
              <button
                type="button"
                onClick={() => setShowExportModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('png')}
                className="w-full p-3 rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white font-bold text-sm flex items-center justify-between cursor-pointer hover:opacity-95"
              >
                <span className="flex items-center gap-2">
                  <FileImage className="w-4 h-4" /> PNG (High Quality)
                </span>
                <Download className="w-4 h-4" />
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('jpeg')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-[#7D2AE8] font-bold text-sm flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileImage className="w-4 h-4 text-[#00C4CC]" /> JPG (Compact)
                </span>
                <Download className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('svg')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-[#7D2AE8] font-bold text-sm flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileCode2 className="w-4 h-4 text-[#7D2AE8]" /> SVG (Vector)
                </span>
                <Download className="w-4 h-4 text-slate-400" />
              </button>

              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('pdf')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-[#00C4CC] font-bold text-sm flex items-center justify-between cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <FileText className="w-4 h-4 text-[#FF4F81]" /> PDF Document ({pages.length} {pages.length === 1 ? 'Page' : 'Pages'})
                </span>
                <Download className="w-4 h-4 text-slate-400" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* PROJECTS MANAGER MODAL */}
      {showProjectsModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 text-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <FolderOpen className="w-5 h-5 text-[#7D2AE8]" />
                <h3 className="text-base font-extrabold">Your Designs (Auto-Saved)</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowProjectsModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  createNewProject()
                  setShowProjectsModal(false)
                  toast.success('Created new blank design')
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Create Blank Design
              </button>
              <button
                type="button"
                onClick={() => {
                  saveCurrentProject()
                  toast.success('Project saved!')
                }}
                className="py-2.5 px-4 rounded-xl border border-slate-200 hover:border-[#7D2AE8] font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              >
                <Save className="w-4 h-4 text-[#7D2AE8]" /> Save Now
              </button>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pt-2 border-t border-slate-100">
              {savedProjects.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-6">No saved projects yet.</p>
              ) : (
                savedProjects.map((proj) => (
                  <div
                    key={proj.id}
                    onClick={() => {
                      loadSavedProject(proj.id)
                      setShowProjectsModal(false)
                      toast.success(`Opened "${proj.title}"`)
                    }}
                    className="p-3 rounded-xl border border-slate-200 hover:border-[#7D2AE8] hover:bg-[#7D2AE8]/5 flex items-center justify-between cursor-pointer"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-800">{proj.title}</div>
                      <div className="text-[11px] text-slate-500">
                        {proj.canvasWidth}×{proj.canvasHeight} • {proj.pages.length} pages •{' '}
                        {new Date(proj.updatedAt).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        deleteSavedProject(proj.id)
                      }}
                      className="p-1.5 rounded hover:bg-red-100 text-slate-400 hover:text-red-600 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* COLLABORATION ROOM MODAL */}
      {showCollabModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md p-6 text-slate-900 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#7D2AE8]" />
                <h3 className="text-base font-extrabold">Live Multiplayer Room</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCollabModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {collabRoomId ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
                  Connected as <strong>{peerIdentity.name}</strong> in room <strong className="font-mono">{collabRoomId}</strong> ({remoteCursors.length + 1} active).
                </div>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const url = `${window.location.origin}/design?room=${collabRoomId}`
                      navigator.clipboard.writeText(url)
                      toast.success('Copied invite link! Open in another tab or browser to test live cursors.')
                    }}
                    className="flex-1 py-2.5 px-3 rounded-xl bg-[#7D2AE8] text-white font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copy Invite Link
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setCollabRoomId(null)
                      setSearchParams({})
                      toast.info('Left collaboration room')
                    }}
                    className="py-2.5 px-3 rounded-xl border border-red-200 text-red-600 font-bold text-xs cursor-pointer hover:bg-red-50"
                  >
                    Leave
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-xs text-slate-500">
                  Start a live room to sync cursors, edits, and pinned comments across tabs or devices in real time.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const id = `opencanva-${Math.random().toString(36).slice(2, 7)}`
                    setCollabRoomId(id)
                    setSearchParams({ room: id })
                    toast.success(`Started live room: ${id}`)
                  }}
                  className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white font-bold text-xs cursor-pointer"
                >
                  Start New Live Room
                </button>
                <div className="flex gap-2 pt-2 border-t border-slate-100">
                  <input
                    value={roomInput}
                    onChange={(e) => setRoomInput(e.target.value)}
                    placeholder="Enter Room ID (e.g. opencanva-abc12)"
                    className="flex-1 h-9 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#7D2AE8]/30"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!roomInput.trim()) return
                      setCollabRoomId(roomInput.trim())
                      setSearchParams({ room: roomInput.trim() })
                      toast.success(`Joined room ${roomInput.trim()}`)
                    }}
                    className="px-4 rounded-xl bg-slate-900 text-white font-bold text-xs cursor-pointer"
                  >
                    Join
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SOCIAL AUTO-SCHEDULER MODAL */}
      <SocialSchedulerModal
        isOpen={showSchedulerModal}
        onClose={() => setShowSchedulerModal(false)}
        activePage={activePage}
        canvasWidth={canvasWidth}
        canvasHeight={canvasHeight}
        title={title}
      />

      {/* FULLSCREEN PRESENT MODE */}
      {presentSlides && (
        <div className="fixed inset-0 z-50 bg-[#0E1318] flex flex-col items-center justify-center p-6 select-none">
          <div className="absolute top-4 right-4 flex items-center gap-3">
            <span className="text-xs font-bold text-white/70 bg-white/10 px-3 py-1.5 rounded-full">
              Slide {presentIndex + 1} / {presentSlides.length}
            </span>
            <button
              type="button"
              onClick={() => setPresentSlides(null)}
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center cursor-pointer"
              title="Exit Present Mode (Esc)"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <img
            src={presentSlides[presentIndex]}
            alt={`Slide ${presentIndex + 1}`}
            className="max-h-[82vh] max-w-[90vw] object-contain rounded-xl shadow-2xl border border-white/10"
          />

          <div className="mt-5 flex items-center gap-3">
            <button
              type="button"
              disabled={presentIndex === 0}
              onClick={() => setPresentIndex((i) => Math.max(0, i - 1))}
              className="px-4 py-2 rounded-full bg-white/10 hover:bg-white/20 text-white text-xs font-bold flex items-center gap-1 disabled:opacity-30 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" /> Prev
            </button>
            <button
              type="button"
              disabled={presentIndex === presentSlides.length - 1}
              onClick={() => setPresentIndex((i) => Math.min(presentSlides.length - 1, i + 1))}
              className="px-4 py-2 rounded-full bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white text-xs font-bold flex items-center gap-1 disabled:opacity-30 cursor-pointer"
            >
              Next <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
