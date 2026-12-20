import { ArrowRight, Film, Layers, Package, User, X } from 'lucide-react'
import { WORKFLOW_TEMPLATES, type WorkflowTemplate } from '@/lib/templates'

interface WorkflowTemplatesModalProps {
  isOpen: boolean
  onClose: () => void
  onSelectTemplate: (template: WorkflowTemplate) => void
}

export function WorkflowTemplatesModal({
  isOpen,
  onClose,
  onSelectTemplate,
}: WorkflowTemplatesModalProps) {
  if (!isOpen) return null

  const getIcon = (icon: string) => {
    switch (icon) {
      case 'Film':
        return <Film className="w-5 h-5 text-violet-400" />
      case 'User':
        return <User className="w-5 h-5 text-amber-400" />
      default:
        return <Package className="w-5 h-5 text-cyan-400" />
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in duration-200">
      <div className="relative w-full max-w-2xl rounded-3xl bg-[#0c0e14] border border-white/10 shadow-[0_25px_60px_rgba(0,0,0,0.8)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-violet-500/20 to-cyan-500/20 border border-white/10 flex items-center justify-center">
              <Layers className="w-4 h-4 text-white" />
            </div>
            <div>
              <h2 className="text-base font-black text-white tracking-tight flex items-center gap-2">
                Workflow Presets & Templates
                <span className="text-[10px] font-black uppercase tracking-widest text-violet-300 bg-violet-500/20 px-2.5 py-0.5 rounded-full border border-violet-500/30">
                  Ready to run
                </span>
              </h2>
              <p className="text-xs text-white/40">Load pre-configured production nodes and pipelines in one click</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/5 hover:bg-white/10 text-white/50 hover:text-white flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Templates Grid */}
        <div className="p-6 grid gap-4 max-h-[65vh] overflow-y-auto">
          {WORKFLOW_TEMPLATES.map((tpl) => (
            <div
              key={tpl.id}
              onClick={() => {
                onSelectTemplate(tpl)
                onClose()
              }}
              className="group p-5 rounded-2xl bg-white/[0.03] hover:bg-white/[0.06] border border-white/[0.06] hover:border-violet-500/40 transition-all duration-300 cursor-pointer flex items-center justify-between gap-4"
            >
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-white/[0.05] border border-white/10 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                  {getIcon(tpl.icon)}
                </div>
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="text-sm font-bold text-white group-hover:text-violet-300 transition-colors">
                      {tpl.title}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-white/5 text-white/60 border border-white/10">
                      {tpl.category}
                    </span>
                    <span className="text-[9px] font-black uppercase tracking-widest px-2 py-0.5 rounded-full bg-violet-500/20 text-violet-300 border border-violet-500/30">
                      {tpl.badge}
                    </span>
                  </div>
                  <p className="text-xs text-white/50 leading-relaxed max-w-md">{tpl.description}</p>
                </div>
              </div>

              <button className="shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold bg-white/5 group-hover:bg-violet-600 text-white/70 group-hover:text-white transition-all shadow-md group-hover:shadow-violet-600/30">
                <span>Load</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
