import {
  Aperture,
  FolderOpen,
  Home,
  LayoutTemplate,
  Palette,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Wand2,
  Workflow,
  X,
} from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { CANVA_BRAND_COLORS, DESIGN_TEMPLATES } from '@/lib/designTemplates'
import { CANVAS_PRESETS, useDesignStore } from '@/stores/designStore'

type HomeSection = 'home' | 'projects' | 'templates' | 'brand' | 'apps'

export default function CanvaHome() {
  const navigate = useNavigate()
  const [section, setSection] = useState<HomeSection>('home')
  const [searchQuery, setSearchQuery] = useState('')
  const [showCustomModal, setShowCustomModal] = useState(false)
  const [customW, setCustomW] = useState(1080)
  const [customH, setCustomH] = useState(1080)

  const savedProjects = useDesignStore((s) => s.savedProjects)
  const createNewProject = useDesignStore((s) => s.createNewProject)
  const loadSavedProject = useDesignStore((s) => s.loadSavedProject)
  const deleteSavedProject = useDesignStore((s) => s.deleteSavedProject)
  const loadTemplate = useDesignStore((s) => s.loadTemplate)

  const q = searchQuery.trim().toLowerCase()
  const filteredTemplates = DESIGN_TEMPLATES.filter(
    (t) => !q || t.name.toLowerCase().includes(q) || t.category.toLowerCase().includes(q)
  )
  const filteredProjects = savedProjects.filter(
    (p) => !q || p.title.toLowerCase().includes(q)
  )

  const openPreset = (width: number, height: number, name: string) => {
    createNewProject(width, height, name)
    navigate('/design')
  }

  const openTemplate = (tpl: (typeof DESIGN_TEMPLATES)[number]) => {
    loadTemplate(tpl.width, tpl.height, tpl.pages, tpl.name)
    navigate('/design')
  }

  const openProject = (id: string) => {
    loadSavedProject(id)
    navigate('/design')
  }

  return (
    <div className="h-screen w-screen flex bg-[#F8F9FB] text-[#0E1318] overflow-hidden select-none">
      {/* Canva Left Navigation Rail */}
      <aside className="w-60 bg-white border-r border-slate-200 flex flex-col p-4 shrink-0">
        <div className="flex items-center gap-2.5 px-2 mb-5">
          <div
            className="w-9 h-9 rounded-xl flex items-center justify-center shadow-sm"
            style={{ background: 'linear-gradient(135deg, #00C4CC 0%, #7D2AE8 100%)' }}
          >
            <Aperture className="w-5 h-5 text-white stroke-[2.2]" />
          </div>
          <div>
            <div className="font-extrabold text-base tracking-tight font-display leading-none">OPENCANVA</div>
            <div className="text-[10px] font-bold text-[#7D2AE8] tracking-wider uppercase mt-0.5">Open Design Suite</div>
          </div>
        </div>

        <button
          type="button"
          onClick={() => openPreset(1080, 1080, 'Untitled Design')}
          className="w-full py-2.5 px-4 rounded-xl bg-[#7D2AE8] hover:bg-[#6a21cc] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md shadow-[#7D2AE8]/25 transition-all cursor-pointer mb-5"
        >
          <Plus className="w-4 h-4" />
          <span>Create a design</span>
        </button>

        <nav className="space-y-1 flex-1">
          {(
            [
              { id: 'home', label: 'Home', icon: Home },
              { id: 'projects', label: 'Projects', icon: FolderOpen },
              { id: 'templates', label: 'Templates', icon: LayoutTemplate },
              { id: 'brand', label: 'Brand Kit', icon: Palette },
              { id: 'apps', label: 'OpenCanva AI', icon: Sparkles },
            ] as const
          ).map((item) => {
            const Icon = item.icon
            const active = section === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setSection(item.id)}
                className={`w-full px-3 py-2.5 rounded-xl flex items-center gap-3 text-sm font-semibold transition-all cursor-pointer ${
                  active
                    ? 'bg-[#7D2AE8]/10 text-[#7D2AE8]'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{item.label}</span>
              </button>
            )
          })}
        </nav>

        {/* Quick Links to AI Studio & Flow */}
        <div className="pt-4 border-t border-slate-200 space-y-1.5">
          <button
            type="button"
            onClick={() => navigate('/studio')}
            className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-[#00C4CC]/15 hover:text-[#008C92] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Wand2 className="w-3.5 h-3.5 text-[#00C4CC]" />
            <span>Open AI Image Studio</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/flow')}
            className="w-full px-3 py-2 rounded-xl bg-slate-100 hover:bg-[#7D2AE8]/10 hover:text-[#7D2AE8] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Workflow className="w-3.5 h-3.5 text-[#7D2AE8]" />
            <span>Open Flow Canvas</span>
          </button>
        </div>
      </aside>

      {/* Main Content Feed */}
      <main className="flex-1 overflow-y-auto p-6 lg:p-8 space-y-8">
        {/* Hero Banner ("What will you design today?") */}
        <section
          className="rounded-3xl p-8 text-white shadow-lg relative overflow-hidden"
          style={{ background: 'linear-gradient(120deg, #00C4CC 0%, #5A32FA 52%, #7D2AE8 100%)' }}
        >
          <div className="max-w-3xl mx-auto text-center space-y-5 relative z-10">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight font-display">
              What will you design today?
            </h1>

            <div className="relative max-w-xl mx-auto">
              <Search className="w-4 h-4 text-slate-400 absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search templates, formats, or your recent designs..."
                className="w-full h-12 pl-11 pr-4 rounded-2xl bg-white text-slate-900 text-sm font-medium shadow-xl placeholder:text-slate-400 focus:outline-none focus:ring-4 focus:ring-white/30"
              />
            </div>

            {/* Quick Format Pills */}
            <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
              {CANVAS_PRESETS.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => openPreset(p.width, p.height, p.name)}
                  className="px-3.5 py-1.5 rounded-full bg-white/15 hover:bg-white/25 backdrop-blur-sm text-xs font-bold text-white border border-white/20 transition-all cursor-pointer"
                >
                  {p.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setShowCustomModal(true)}
                className="px-3.5 py-1.5 rounded-full bg-black/25 hover:bg-black/35 text-xs font-bold text-white border border-white/20 transition-all cursor-pointer"
              >
                + Custom size
              </button>
            </div>
          </div>
        </section>

        {/* SECTION: APPS */}
        {section === 'apps' && (
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold">OpenCanva AI Apps &amp; Engines</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <button
                type="button"
                onClick={() => navigate('/studio')}
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-[#00C4CC] text-left shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#00C4CC]/15 text-[#008C92] flex items-center justify-center mb-3">
                  <Wand2 className="w-5 h-5" />
                </div>
                <div className="font-extrabold text-sm">AI Image Studio</div>
                <p className="text-xs text-slate-500 mt-1">
                  Generate high-res AI art, inpaint/retouch, upscale 8K, and send straight to Canva Design Studio.
                </p>
              </button>

              <button
                type="button"
                onClick={() => navigate('/flow')}
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-[#7D2AE8] text-left shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#7D2AE8]/15 text-[#7D2AE8] flex items-center justify-center mb-3">
                  <Workflow className="w-5 h-5" />
                </div>
                <div className="font-extrabold text-sm">Flow Canvas (Node AI)</div>
                <p className="text-xs text-slate-500 mt-1">
                  Build multi-step AI pipelines with Prompt Architect, Batch Image, Video Generator, and Clarity Upscaler nodes.
                </p>
              </button>

              <button
                type="button"
                onClick={() => openPreset(1080, 1080, 'AI Design')}
                className="p-5 rounded-2xl bg-white border border-slate-200 hover:border-[#FF4F81] text-left shadow-sm hover:shadow-md transition-all cursor-pointer"
              >
                <div className="w-10 h-10 rounded-xl bg-[#FF4F81]/15 text-[#FF4F81] flex items-center justify-center mb-3">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="font-extrabold text-sm">OpenCanva Design Studio</div>
                <p className="text-xs text-slate-500 mt-1">
                  Full graphic editor with templates, 200k+ SVG icons, free stock, BG remover, live collab & PDF export.
                </p>
              </button>
            </div>
          </section>
        )}

        {/* SECTION: BRAND KIT */}
        {section === 'brand' && (
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold">Brand Kit Colors</h2>
            <div className="p-6 rounded-2xl bg-white border border-slate-200 space-y-4">
              <div className="text-xs font-bold text-slate-500 uppercase tracking-wider">Canva & Studio Palette</div>
              <div className="flex flex-wrap gap-3">
                {CANVA_BRAND_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => {
                      navigator.clipboard.writeText(c)
                      toast.success(`Copied ${c}`)
                    }}
                    className="flex flex-col items-center gap-1.5 cursor-pointer group"
                  >
                    <div
                      className="w-14 h-14 rounded-2xl border border-slate-200 shadow-sm group-hover:scale-105 transition-transform"
                      style={{ background: c }}
                    />
                    <span className="text-[11px] font-mono text-slate-600">{c}</span>
                  </button>
                ))}
              </div>
            </div>
          </section>
        )}

        {/* TEMPLATES GRID */}
        {(section === 'home' || section === 'templates') && (
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-extrabold">Templates for you</h2>
              <button
                type="button"
                onClick={() => openPreset(1080, 1080, 'Blank Design')}
                className="text-xs font-bold text-[#7D2AE8] hover:underline cursor-pointer"
              >
                Start from blank →
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-4">
              {filteredTemplates.map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => openTemplate(tpl)}
                  className="group text-left rounded-2xl overflow-hidden bg-white border border-slate-200 hover:border-[#7D2AE8] shadow-sm hover:shadow-lg transition-all cursor-pointer"
                >
                  <div
                    className="h-32 w-full p-3 flex flex-col justify-between relative overflow-hidden"
                    style={{ background: tpl.previewGradient }}
                  >
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-black/10 pointer-events-none" />
                    <span className="relative z-10 self-end text-[10px] font-bold px-2 py-0.5 rounded-full bg-black/50 text-white">
                      {tpl.badge}
                    </span>
                    <span className="relative z-10 text-sm font-extrabold text-white drop-shadow">{tpl.name}</span>
                  </div>
                  <div className="px-3.5 py-2.5 flex items-center justify-between text-xs text-slate-500">
                    <span>{tpl.category}</span>
                    <span className="font-bold text-[#7D2AE8] group-hover:translate-x-0.5 transition-transform">
                      Edit →
                    </span>
                  </div>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* RECENT DESIGNS */}
        {(section === 'home' || section === 'projects') && (
          <section className="space-y-4">
            <h2 className="text-lg font-extrabold">Recent designs</h2>
            {filteredProjects.length === 0 ? (
              <div className="p-10 rounded-2xl bg-white border border-dashed border-slate-300 text-center space-y-3">
                <p className="text-sm text-slate-500">No saved designs yet. Pick a template or create a blank design!</p>
                <button
                  type="button"
                  onClick={() => openPreset(1080, 1080, 'My First Design')}
                  className="px-4 py-2 rounded-xl bg-[#7D2AE8] text-white text-xs font-bold cursor-pointer"
                >
                  + Create New Design
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {filteredProjects.map((proj) => {
                  const firstPage = proj.pages[0]
                  return (
                    <div
                      key={proj.id}
                      onClick={() => openProject(proj.id)}
                      className="group rounded-2xl overflow-hidden bg-white border border-slate-200 hover:border-[#00C4CC] shadow-sm hover:shadow-md transition-all cursor-pointer"
                    >
                      <div
                        className="h-32 w-full p-3 flex items-end justify-between relative overflow-hidden border-b border-slate-100"
                        style={{ background: firstPage?.background || '#f1f5f9' }}
                      >
                        <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent pointer-events-none" />
                        <span className="relative z-10 text-xs font-bold text-white drop-shadow truncate">
                          {firstPage?.elements.length || 0} elements • {proj.pages.length} pages
                        </span>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            deleteSavedProject(proj.id)
                            toast.info('Deleted project')
                          }}
                          className="relative z-10 p-1.5 rounded-lg bg-black/40 hover:bg-red-500 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                          title="Delete design"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                      <div className="p-3">
                        <div className="text-sm font-bold text-slate-800 truncate">{proj.title}</div>
                        <div className="text-[11px] text-slate-400">
                          {proj.canvasWidth}×{proj.canvasHeight} • {new Date(proj.updatedAt).toLocaleDateString()}
                        </div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </section>
        )}
      </main>

      {/* CUSTOM SIZE MODAL */}
      {showCustomModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-2xl w-full max-w-xs p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-extrabold">Custom Size</h3>
              <button
                type="button"
                onClick={() => setShowCustomModal(false)}
                className="p-1 rounded-full hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">Width (px)</label>
                <input
                  type="number"
                  min={100}
                  max={4096}
                  value={customW}
                  onChange={(e) => setCustomW(Number(e.target.value) || 1080)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm font-semibold"
                />
              </div>
              <div>
                <label className="text-xs font-bold text-slate-500 block mb-1">Height (px)</label>
                <input
                  type="number"
                  min={100}
                  max={4096}
                  value={customH}
                  onChange={(e) => setCustomH(Number(e.target.value) || 1080)}
                  className="w-full h-9 px-3 rounded-xl border border-slate-200 text-sm font-semibold"
                />
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setShowCustomModal(false)
                openPreset(customW, customH, `Custom ${customW}×${customH}`)
              }}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white font-bold text-sm cursor-pointer"
            >
              Create new design
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
