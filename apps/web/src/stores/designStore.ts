import { create } from 'zustand'

export type DesignElementType = 'text' | 'shape' | 'image' | 'path'

export type ShapeKind = 'rect' | 'circle' | 'triangle' | 'star' | 'pill' | 'line' | 'arrow'

export interface ImageFilters {
  brightness: number // 100 default
  contrast: number // 100 default
  saturate: number // 100 default
  blur: number // 0 default
  grayscale: number // 0 default
  sepia: number // 0 default
}

export interface DesignElement {
  id: string
  type: DesignElementType
  name: string
  x: number
  y: number
  width: number
  height: number
  rotation: number
  opacity: number
  locked?: boolean
  hidden?: boolean
  // Text properties
  text?: string
  fontSize?: number
  fontFamily?: string
  fontWeight?: string
  fontStyle?: 'normal' | 'italic'
  textDecoration?: 'none' | 'underline'
  textAlign?: 'left' | 'center' | 'right'
  color?: string
  letterSpacing?: number
  lineHeight?: number
  uppercase?: boolean
  textShadow?: boolean
  textStrokeColor?: string
  textStrokeWidth?: number
  textBgColor?: string
  groupId?: string
  // Shape properties
  shapeKind?: ShapeKind
  fill?: string
  stroke?: string
  strokeWidth?: number
  borderRadius?: number
  // Image properties
  src?: string
  flipX?: boolean
  flipY?: boolean
  clipMask?: 'none' | 'circle' | 'arch' | 'hexagon' | 'diamond'
  filters?: ImageFilters
  // Freehand path properties
  points?: Array<{ x: number; y: number }>
  // Animation
  animation?: 'none' | 'fade' | 'pop' | 'rise' | 'slide'
}

export interface DesignPage {
  id: string
  name: string
  background: string
  notes?: string
  elements: DesignElement[]
}

export interface CanvasPreset {
  id: string
  name: string
  width: number
  height: number
  category: string
}

export const CANVAS_PRESETS: CanvasPreset[] = [
  { id: 'ig-post', name: 'Instagram Post', width: 1080, height: 1080, category: 'Social' },
  { id: 'ig-story', name: 'Instagram Story / Reel', width: 1080, height: 1920, category: 'Social' },
  { id: 'yt-thumb', name: 'YouTube Thumbnail', width: 1280, height: 720, category: 'Video' },
  { id: 'presentation', name: 'Presentation (16:9)', width: 1920, height: 1080, category: 'Presentation' },
  { id: 'poster', name: 'Poster / Flyer', width: 1200, height: 1600, category: 'Print' },
  { id: 'fb-cover', name: 'Twitter / X Banner', width: 1500, height: 500, category: 'Social' },
]

export interface SavedDesignProject {
  id: string
  title: string
  canvasWidth: number
  canvasHeight: number
  pages: DesignPage[]
  updatedAt: number
}

const PROJECTS_STORAGE_KEY = 'pixza_design_projects_v1'

function loadProjectsFromStorage(): SavedDesignProject[] {
  try {
    const raw = localStorage.getItem(PROJECTS_STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function persistProjectsToStorage(projects: SavedDesignProject[]) {
  try {
    localStorage.setItem(PROJECTS_STORAGE_KEY, JSON.stringify(projects.slice(0, 20)))
  } catch {
    // Ignore storage quota errors
  }
}

export interface CanvasComment {
  id: string
  pageId: string
  x: number
  y: number
  author: string
  color: string
  text: string
  resolved: boolean
  createdAt: number
}

export interface RemoteCursor {
  peerId: string
  name: string
  color: string
  x: number
  y: number
  updatedAt?: number
}

interface HistorySnapshot {
  pages: DesignPage[]
  activePageId: string
  canvasWidth: number
  canvasHeight: number
}

interface DesignState {
  title: string
  canvasWidth: number
  canvasHeight: number
  pages: DesignPage[]
  activePageId: string
  selectedId: string | null
  selectedIds: string[]
  editingTextId: string | null
  currentProjectId: string
  savedProjects: SavedDesignProject[]
  zoom: number
  isDrawMode: boolean
  drawColor: string
  drawStrokeWidth: number
  isCommentMode: boolean
  comments: CanvasComment[]
  remoteCursors: RemoteCursor[]
  collabRoomId: string | null
  showRulers: boolean
  showGuides: boolean
  gridView: boolean
  lastSavedAt: number | null
  clipboard: DesignElement | null
  past: HistorySnapshot[]
  future: HistorySnapshot[]

  // Actions
  setTitle: (title: string) => void
  setCanvasSize: (width: number, height: number) => void
  setZoom: (zoom: number) => void
  setSelectedId: (id: string | null) => void
  toggleSelectId: (id: string) => void
  groupSelected: () => void
  ungroupSelected: () => void
  saveCurrentProject: () => void
  loadSavedProject: (id: string) => void
  createNewProject: (width?: number, height?: number, title?: string) => void
  deleteSavedProject: (id: string) => void
  setPageNotes: (notes: string) => void
  toggleRulers: () => void
  toggleGuides: () => void
  toggleGridView: () => void
  setEditingTextId: (id: string | null) => void
  setDrawMode: (enabled: boolean) => void
  setDrawColor: (color: string) => void
  setDrawStrokeWidth: (w: number) => void
  setCommentMode: (enabled: boolean) => void
  addComment: (x: number, y: number, text: string, author: string, color: string) => void
  toggleResolveComment: (id: string) => void
  deleteComment: (id: string) => void
  setRemoteCursors: (cursors: RemoteCursor[]) => void
  setCollabRoomId: (roomId: string | null) => void
  applyRemoteState: (payload: {
    pages?: DesignPage[]
    comments?: CanvasComment[]
    title?: string
    canvasWidth?: number
    canvasHeight?: number
  }) => void

  // Page actions
  addPage: () => void
  duplicatePage: (pageId: string) => void
  deletePage: (pageId: string) => void
  setActivePage: (pageId: string) => void
  setPageBackground: (background: string) => void

  // Element actions
  addElement: (el: Omit<DesignElement, 'id'>) => string
  updateElement: (id: string, patch: Partial<DesignElement>, recordHistory?: boolean) => void
  deleteElement: (id: string) => void
  duplicateElement: (id: string) => void
  reorderElement: (id: string, direction: 'up' | 'down' | 'top' | 'bottom') => void
  alignElement: (id: string, align: 'left' | 'center' | 'right' | 'top' | 'middle' | 'bottom') => void
  copySelected: () => void
  pasteClipboard: () => void

  // Template & History
  loadTemplate: (width: number, height: number, pages: DesignPage[], title?: string) => void
  pushHistory: () => void
  undo: () => void
  redo: () => void
}

const createId = (prefix = 'el') => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`

const INITIAL_PAGE_ID = 'page-1'

const initialPages: DesignPage[] = [
  {
    id: INITIAL_PAGE_ID,
    name: 'Page 1',
    background: '#ffffff',
    elements: [
      {
        id: 'welcome-bg-shape',
        type: 'shape',
        name: 'Accent Blob',
        shapeKind: 'circle',
        x: 640,
        y: -120,
        width: 560,
        height: 560,
        rotation: 0,
        opacity: 0.14,
        fill: '#00C4CC',
        stroke: 'transparent',
        strokeWidth: 0,
      },
      {
        id: 'welcome-bg-shape-2',
        type: 'shape',
        name: 'Violet Orb',
        shapeKind: 'circle',
        x: -140,
        y: 650,
        width: 520,
        height: 520,
        rotation: 0,
        opacity: 0.14,
        fill: '#7D2AE8',
        stroke: 'transparent',
        strokeWidth: 0,
      },
      {
        id: 'welcome-badge',
        type: 'shape',
        name: 'Pill Badge',
        shapeKind: 'pill',
        x: 370,
        y: 340,
        width: 340,
        height: 54,
        rotation: 0,
        opacity: 1,
        fill: '#7D2AE8',
        stroke: 'transparent',
        strokeWidth: 0,
        borderRadius: 999,
      },
      {
        id: 'welcome-badge-text',
        type: 'text',
        name: 'Badge Label',
        x: 370,
        y: 350,
        width: 340,
        height: 40,
        rotation: 0,
        opacity: 1,
        text: 'PIXZA × CANVA STUDIO',
        fontSize: 22,
        fontFamily: 'Outfit',
        fontWeight: '700',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        color: '#ffffff',
        letterSpacing: 2,
        lineHeight: 1.2,
      },
      {
        id: 'welcome-title',
        type: 'text',
        name: 'Main Headline',
        x: 120,
        y: 430,
        width: 840,
        height: 180,
        rotation: 0,
        opacity: 1,
        text: 'Design Anything.\nGenerate with AI.',
        fontSize: 78,
        fontFamily: 'Outfit',
        fontWeight: '800',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        color: '#0E1318',
        letterSpacing: -1,
        lineHeight: 1.12,
      },
      {
        id: 'welcome-sub',
        type: 'text',
        name: 'Subtitle',
        x: 180,
        y: 640,
        width: 720,
        height: 80,
        rotation: 0,
        opacity: 0.72,
        text: 'Double-click any text to edit, pick a template on the left, or generate AI art in Magic Studio.',
        fontSize: 28,
        fontFamily: 'Plus Jakarta Sans',
        fontWeight: '500',
        fontStyle: 'normal',
        textDecoration: 'none',
        textAlign: 'center',
        color: '#334155',
        letterSpacing: 0,
        lineHeight: 1.4,
      },
    ],
  },
]

const clonePages = (pages: DesignPage[]): DesignPage[] => JSON.parse(JSON.stringify(pages))

export const useDesignStore = create<DesignState>((set, get) => ({
  title: 'Untitled Design',
  canvasWidth: 1080,
  canvasHeight: 1080,
  pages: initialPages,
  activePageId: INITIAL_PAGE_ID,
  selectedId: null,
  selectedIds: [],
  editingTextId: null,
  currentProjectId: 'proj-default',
  savedProjects: loadProjectsFromStorage(),
  zoom: 0.55,
  isDrawMode: false,
  drawColor: '#7D2AE8',
  drawStrokeWidth: 8,
  isCommentMode: false,
  comments: [],
  remoteCursors: [],
  collabRoomId: null,
  showRulers: false,
  showGuides: false,
  gridView: false,
  lastSavedAt: null,
  clipboard: null,
  past: [],
  future: [],

  pushHistory: () => {
    const { pages, activePageId, canvasWidth, canvasHeight, past } = get()
    const snapshot: HistorySnapshot = {
      pages: clonePages(pages),
      activePageId,
      canvasWidth,
      canvasHeight,
    }
    set({
      past: [...past.slice(-29), snapshot],
      future: [],
    })
  },

  undo: () => {
    const { past, future, pages, activePageId, canvasWidth, canvasHeight } = get()
    if (past.length === 0) return
    const prev = past[past.length - 1]
    const currentSnapshot: HistorySnapshot = {
      pages: clonePages(pages),
      activePageId,
      canvasWidth,
      canvasHeight,
    }
    set({
      pages: clonePages(prev.pages),
      activePageId: prev.activePageId,
      canvasWidth: prev.canvasWidth,
      canvasHeight: prev.canvasHeight,
      past: past.slice(0, -1),
      future: [currentSnapshot, ...future.slice(0, 29)],
      selectedId: null,
      editingTextId: null,
    })
  },

  redo: () => {
    const { past, future, pages, activePageId, canvasWidth, canvasHeight } = get()
    if (future.length === 0) return
    const next = future[0]
    const currentSnapshot: HistorySnapshot = {
      pages: clonePages(pages),
      activePageId,
      canvasWidth,
      canvasHeight,
    }
    set({
      pages: clonePages(next.pages),
      activePageId: next.activePageId,
      canvasWidth: next.canvasWidth,
      canvasHeight: next.canvasHeight,
      past: [...past.slice(-29), currentSnapshot],
      future: future.slice(1),
      selectedId: null,
      editingTextId: null,
    })
  },

  setTitle: (title) => set({ title }),

  setCanvasSize: (canvasWidth, canvasHeight) => {
    get().pushHistory()
    set({ canvasWidth, canvasHeight })
  },

  setZoom: (zoom) => set({ zoom: Math.min(2, Math.max(0.15, zoom)) }),
  setSelectedId: (selectedId) => set({ selectedId }),
  setEditingTextId: (editingTextId) => set({ editingTextId }),
  setDrawMode: (isDrawMode) => set({ isDrawMode, selectedId: null, editingTextId: null }),
  setDrawColor: (drawColor) => set({ drawColor }),
  setDrawStrokeWidth: (drawStrokeWidth) => set({ drawStrokeWidth }),

  addPage: () => {
    get().pushHistory()
    const { pages } = get()
    const newPage: DesignPage = {
      id: createId('page'),
      name: `Page ${pages.length + 1}`,
      background: '#ffffff',
      elements: [],
    }
    set({
      pages: [...pages, newPage],
      activePageId: newPage.id,
      selectedId: null,
      editingTextId: null,
    })
  },

  duplicatePage: (pageId) => {
    get().pushHistory()
    const { pages } = get()
    const idx = pages.findIndex((p) => p.id === pageId)
    if (idx === -1) return
    const src = pages[idx]
    const copy: DesignPage = {
      id: createId('page'),
      name: `${src.name} (Copy)`,
      background: src.background,
      elements: src.elements.map((el) => ({ ...JSON.parse(JSON.stringify(el)), id: createId('el') })),
    }
    const nextPages = [...pages.slice(0, idx + 1), copy, ...pages.slice(idx + 1)]
    set({ pages: nextPages, activePageId: copy.id, selectedId: null })
  },

  deletePage: (pageId) => {
    const { pages, activePageId } = get()
    if (pages.length <= 1) return
    get().pushHistory()
    const nextPages = pages.filter((p) => p.id !== pageId)
    const nextActive = activePageId === pageId ? nextPages[0].id : activePageId
    set({ pages: nextPages, activePageId: nextActive, selectedId: null })
  },

  setActivePage: (activePageId) => set({ activePageId, selectedId: null, editingTextId: null }),

  setPageBackground: (background) => {
    get().pushHistory()
    const { pages, activePageId } = get()
    set({
      pages: pages.map((p) => (p.id === activePageId ? { ...p, background } : p)),
    })
  },

  addElement: (el) => {
    get().pushHistory()
    const id = createId('el')
    const newEl: DesignElement = { ...el, id }
    const { pages, activePageId } = get()
    set({
      pages: pages.map((p) =>
        p.id === activePageId ? { ...p, elements: [...p.elements, newEl] } : p
      ),
      selectedId: id,
    })
    return id
  },

  updateElement: (id, patch, recordHistory = false) => {
    if (recordHistory) get().pushHistory()
    const { pages, activePageId } = get()
    set({
      pages: pages.map((p) =>
        p.id === activePageId
          ? {
              ...p,
              elements: p.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
            }
          : p
      ),
    })
  },

  deleteElement: (id) => {
    get().pushHistory()
    const { pages, activePageId, selectedId, editingTextId } = get()
    set({
      pages: pages.map((p) =>
        p.id === activePageId
          ? { ...p, elements: p.elements.filter((el) => el.id !== id) }
          : p
      ),
      selectedId: selectedId === id ? null : selectedId,
      editingTextId: editingTextId === id ? null : editingTextId,
    })
  },

  duplicateElement: (id) => {
    const { pages, activePageId } = get()
    const page = pages.find((p) => p.id === activePageId)
    const target = page?.elements.find((e) => e.id === id)
    if (!target) return
    get().pushHistory()
    const newId = createId('el')
    const copy: DesignElement = {
      ...JSON.parse(JSON.stringify(target)),
      id: newId,
      name: `${target.name} Copy`,
      x: target.x + 28,
      y: target.y + 28,
    }
    set({
      pages: pages.map((p) =>
        p.id === activePageId ? { ...p, elements: [...p.elements, copy] } : p
      ),
      selectedId: newId,
    })
  },

  reorderElement: (id, direction) => {
    get().pushHistory()
    const { pages, activePageId } = get()
    set({
      pages: pages.map((p) => {
        if (p.id !== activePageId) return p
        const idx = p.elements.findIndex((e) => e.id === id)
        if (idx === -1) return p
        const arr = [...p.elements]
        const [item] = arr.splice(idx, 1)
        if (direction === 'top') arr.push(item)
        else if (direction === 'bottom') arr.unshift(item)
        else if (direction === 'up') arr.splice(Math.min(arr.length, idx + 1), 0, item)
        else if (direction === 'down') arr.splice(Math.max(0, idx - 1), 0, item)
        return { ...p, elements: arr }
      }),
    })
  },

  alignElement: (id, align) => {
    const { pages, activePageId, canvasWidth, canvasHeight } = get()
    const page = pages.find((p) => p.id === activePageId)
    const el = page?.elements.find((e) => e.id === id)
    if (!el) return
    get().pushHistory()
    let x = el.x
    let y = el.y
    if (align === 'left') x = 0
    if (align === 'center') x = (canvasWidth - el.width) / 2
    if (align === 'right') x = canvasWidth - el.width
    if (align === 'top') y = 0
    if (align === 'middle') y = (canvasHeight - el.height) / 2
    if (align === 'bottom') y = canvasHeight - el.height
    get().updateElement(id, { x: Math.round(x), y: Math.round(y) })
  },

  copySelected: () => {
    const { pages, activePageId, selectedId } = get()
    if (!selectedId) return
    const page = pages.find((p) => p.id === activePageId)
    const target = page?.elements.find((e) => e.id === selectedId)
    if (target) set({ clipboard: JSON.parse(JSON.stringify(target)) })
  },

  pasteClipboard: () => {
    const { clipboard } = get()
    if (!clipboard) return
    const { id: _old, ...rest } = clipboard
    get().addElement({
      ...rest,
      x: rest.x + 32,
      y: rest.y + 32,
    })
  },

  loadTemplate: (canvasWidth, canvasHeight, pages, title) => {
    get().pushHistory()
    const cloned = clonePages(pages)
    set({
      canvasWidth,
      canvasHeight,
      pages: cloned,
      activePageId: cloned[0]?.id || INITIAL_PAGE_ID,
      selectedId: null,
      editingTextId: null,
      title: title || get().title,
    })
  },

  setCommentMode: (isCommentMode) =>
    set({ isCommentMode, isDrawMode: false, selectedId: null, editingTextId: null }),

  addComment: (x, y, text, author, color) => {
    const { activePageId, comments } = get()
    const c: CanvasComment = {
      id: createId('cmt'),
      pageId: activePageId,
      x,
      y,
      author,
      color,
      text,
      resolved: false,
      createdAt: Date.now(),
    }
    set({ comments: [...comments, c], isCommentMode: false })
  },

  toggleResolveComment: (id) =>
    set({
      comments: get().comments.map((c) => (c.id === id ? { ...c, resolved: !c.resolved } : c)),
    }),

  deleteComment: (id) =>
    set({
      comments: get().comments.filter((c) => c.id !== id),
    }),

  setRemoteCursors: (remoteCursors) => set({ remoteCursors }),

  setCollabRoomId: (collabRoomId) => set({ collabRoomId }),

  toggleSelectId: (id) => {
    const { selectedId, selectedIds } = get()
    const base = selectedIds.length > 0 ? selectedIds : selectedId ? [selectedId] : []
    const exists = base.includes(id)
    const next = exists ? base.filter((x) => x !== id) : [...base, id]
    set({ selectedIds: next, selectedId: next[next.length - 1] || null })
  },

  groupSelected: () => {
    const { selectedIds, pages, activePageId } = get()
    if (selectedIds.length < 2) return
    get().pushHistory()
    const groupId = createId('grp')
    set({
      pages: pages.map((p) =>
        p.id === activePageId
          ? {
              ...p,
              elements: p.elements.map((el) => (selectedIds.includes(el.id) ? { ...el, groupId } : el)),
            }
          : p
      ),
    })
  },

  ungroupSelected: () => {
    const { selectedId, selectedIds, pages, activePageId } = get()
    const activePage = pages.find((p) => p.id === activePageId)
    const targetEl = activePage?.elements.find((e) => e.id === selectedId)
    const targetGroupId = targetEl?.groupId
    if (!targetGroupId && selectedIds.length === 0) return
    get().pushHistory()
    set({
      pages: pages.map((p) =>
        p.id === activePageId
          ? {
              ...p,
              elements: p.elements.map((el) =>
                (targetGroupId && el.groupId === targetGroupId) || selectedIds.includes(el.id)
                  ? { ...el, groupId: undefined }
                  : el
              ),
            }
          : p
      ),
    })
  },

  saveCurrentProject: () => {
    const { currentProjectId, title, canvasWidth, canvasHeight, pages, savedProjects } = get()
    const proj: SavedDesignProject = {
      id: currentProjectId,
      title: title || 'Untitled Design',
      canvasWidth,
      canvasHeight,
      pages: clonePages(pages),
      updatedAt: Date.now(),
    }
    const filtered = savedProjects.filter((p) => p.id !== currentProjectId)
    const next = [proj, ...filtered].slice(0, 20)
    persistProjectsToStorage(next)
    set({ savedProjects: next, lastSavedAt: Date.now() })
  },

  loadSavedProject: (id) => {
    const proj = get().savedProjects.find((p) => p.id === id)
    if (!proj) return
    const cloned = clonePages(proj.pages)
    set({
      currentProjectId: proj.id,
      title: proj.title,
      canvasWidth: proj.canvasWidth,
      canvasHeight: proj.canvasHeight,
      pages: cloned,
      activePageId: cloned[0]?.id || INITIAL_PAGE_ID,
      selectedId: null,
      selectedIds: [],
      editingTextId: null,
      gridView: false,
      past: [],
      future: [],
    })
  },

  createNewProject: (width = 1080, height = 1080, title = 'Untitled Design') => {
    const newId = createId('proj')
    const blankPage: DesignPage = {
      id: createId('page'),
      name: 'Page 1',
      background: '#ffffff',
      elements: [],
    }
    set({
      currentProjectId: newId,
      title,
      canvasWidth: width,
      canvasHeight: height,
      pages: [blankPage],
      activePageId: blankPage.id,
      selectedId: null,
      selectedIds: [],
      editingTextId: null,
      gridView: false,
      past: [],
      future: [],
    })
  },

  deleteSavedProject: (id) => {
    const next = get().savedProjects.filter((p) => p.id !== id)
    persistProjectsToStorage(next)
    set({ savedProjects: next })
  },

  setPageNotes: (notes) => {
    const { pages, activePageId } = get()
    set({
      pages: pages.map((p) => (p.id === activePageId ? { ...p, notes } : p)),
    })
  },

  toggleRulers: () => set({ showRulers: !get().showRulers }),
  toggleGuides: () => set({ showGuides: !get().showGuides }),
  toggleGridView: () => set({ gridView: !get().gridView }),

  applyRemoteState: (payload) => {
    const patch: Partial<DesignState> = {}
    if (Array.isArray(payload.pages) && payload.pages.length > 0) {
      patch.pages = payload.pages
    }
    if (Array.isArray(payload.comments)) {
      patch.comments = payload.comments
    }
    if (typeof payload.title === 'string') {
      patch.title = payload.title
    }
    if (typeof payload.canvasWidth === 'number' && typeof payload.canvasHeight === 'number') {
      patch.canvasWidth = payload.canvasWidth
      patch.canvasHeight = payload.canvasHeight
    }
    set(patch)
  },
}))
