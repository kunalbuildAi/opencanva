import { Handle, type NodeProps, Position } from '@xyflow/react'
import { Copy, Loader2, Trash2, Wand2, Zap } from 'lucide-react'
import { memo, useState } from 'react'
import { toast } from 'sonner'
import { getApiBaseUrl } from '@/lib/api'
import { useFlowStore } from '@/stores/flowStore'

export interface PromptEnhancerNodeData extends Record<string, unknown> {
  initialPrompt?: string
  enhancedPrompt?: string
}

interface PromptEnhancerNodeProps extends NodeProps {
  data: PromptEnhancerNodeData
}

const STYLE_PRESETS = [
  'Photorealistic 8K',
  'Cinematic 35mm',
  'Moody Cyberpunk',
  'Anime Studio Ghibli',
  'Unreal Engine 5 Render',
  'Editorial Fashion',
]

const LIGHTING_PRESETS = [
  'Golden Hour Rim Light',
  'Moody Volumetric Fog',
  'Studio Softbox Lighting',
  'Neon Reflections',
  'Dramatic Chiaroscuro',
]

function PromptEnhancerNodeComponent({ id, data, selected }: PromptEnhancerNodeProps) {
  const [concept, setConcept] = useState(data.initialPrompt || '')
  const [selectedStyles, setSelectedStyles] = useState<string[]>([])
  const [selectedLighting, setSelectedLighting] = useState<string>('')
  const [enhancedText, setEnhancedText] = useState(data.enhancedPrompt || '')
  const [isEnhancing, setIsEnhancing] = useState(false)

  const toggleStyle = (style: string) => {
    setSelectedStyles((prev) =>
      prev.includes(style) ? prev.filter((s) => s !== style) : [...prev, style]
    )
  }

  const handleEnhance = async () => {
    if (!concept.trim()) {
      toast.error('Please type a base concept first')
      return
    }

    setIsEnhancing(true)
    try {
      const baseUrl = getApiBaseUrl()
      const modifiers = [...selectedStyles, selectedLighting].filter(Boolean).join(', ')
      const promptToSend = modifiers ? `${concept.trim()} [Aesthetic cues: ${modifiers}]` : concept.trim()

      const res = await fetch(`${baseUrl}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'qwen-turbo',
          messages: [
            {
              role: 'system',
              content:
                'You are an expert AI prompt engineer. Take the user concept and modifiers, and expand it into a single, breathtaking, highly descriptive prompt (under 70 words) optimized for FLUX and modern image models. Output ONLY the refined prompt text, no explanations.',
            },
            {
              role: 'user',
              content: promptToSend,
            },
          ],
        }),
      })

      if (!res.ok) {
        // Fallback enhancement if LLM endpoint is unconfigured
        const fallback = `${concept.trim()}, ${modifiers || 'ultra-high resolution masterpiece, 8k, photorealistic, cinematic atmospheric depth, ray-traced reflections'}`
        setEnhancedText(fallback)
        toast.success('Prompt composed with selected style modifiers')
        return
      }

      const json = await res.json()
      const result = json.choices?.[0]?.message?.content?.trim() || ''
      if (result) {
        setEnhancedText(result)
        toast.success('Prompt enhanced with AI intelligence')
      }
    } catch {
      const fallback = `${concept.trim()}, ${[...selectedStyles, selectedLighting].filter(Boolean).join(', ')}, hyper-detailed, 8k, volumetric lighting`
      setEnhancedText(fallback)
      toast.success('Prompt composed!')
    } finally {
      setIsEnhancing(false)
    }
  }

  const handleCopy = () => {
    if (!enhancedText) return
    navigator.clipboard.writeText(enhancedText)
    toast.success('Copied enhanced prompt to clipboard')
  }

  return (
    <div
      className={`relative rounded-3xl p-5 w-[360px] transition-all duration-300 bg-[#0c0e14]/95 border ${
        selected ? 'border-amber-500/80 ring-2 ring-amber-500/30 shadow-[0_0_35px_rgba(245,158,11,0.3)]' : 'border-white/[0.08] shadow-[0_16px_40px_rgba(0,0,0,0.7)]'
      } hover:border-amber-400/40`}
      style={{ backdropFilter: 'blur(20px)' }}
    >
      <Handle type="target" position={Position.Top} className="!w-3.5 !h-3.5 !bg-amber-500 !border-2 !border-[#0c0e14]" />

      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shadow-inner">
            <Wand2 className="w-4 h-4 text-amber-400" />
          </div>
          <div>
            <div className="text-xs font-bold text-white tracking-wide flex items-center gap-1.5">
              <span>Prompt Architect</span>
              <span className="text-[9px] font-black uppercase tracking-widest text-amber-300 bg-amber-500/20 px-2 py-0.5 rounded-full border border-amber-500/30">
                LLM Enhancer
              </span>
            </div>
            <div className="text-[10px] text-white/40">Visual Concept Synthesizer</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {enhancedText && (
            <button
              onClick={handleCopy}
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-colors"
              title="Copy prompt"
            >
              <Copy className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => useFlowStore.getState().deleteCustomNode(id)}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 flex items-center justify-center transition-colors"
            title="Delete prompt node"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Concept input */}
      <div className="space-y-3 mb-3.5">
        <div>
          <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest block mb-1.5">Base Concept</label>
          <textarea
            value={concept}
            onChange={(e) => setConcept(e.target.value)}
            placeholder="e.g. Cyberpunk samurai meditating in a rain-soaked neon garden..."
            rows={2}
            className="w-full text-xs bg-white/[0.04] border border-white/[0.08] rounded-xl p-2.5 text-white placeholder-white/25 focus:outline-none focus:border-amber-500/50 resize-none font-medium leading-relaxed"
          />
        </div>

        {/* Style Chips */}
        <div>
          <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest block mb-1.5">Aesthetic Presets</label>
          <div className="flex flex-wrap gap-1.5">
            {STYLE_PRESETS.map((style) => {
              const active = selectedStyles.includes(style)
              return (
                <button
                  key={style}
                  onClick={() => toggleStyle(style)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                    active
                      ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20 scale-[1.02]'
                      : 'bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/10 border border-white/[0.05]'
                  }`}
                >
                  {style}
                </button>
              )
            })}
          </div>
        </div>

        {/* Lighting Chips */}
        <div>
          <label className="text-[10px] font-bold text-white/40 uppercase tracking-widest block mb-1.5">Lighting & Atmosphere</label>
          <div className="flex flex-wrap gap-1.5">
            {LIGHTING_PRESETS.map((light) => {
              const active = selectedLighting === light
              return (
                <button
                  key={light}
                  onClick={() => setSelectedLighting(active ? '' : light)}
                  className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all ${
                    active
                      ? 'bg-amber-500 text-black shadow-md shadow-amber-500/20 scale-[1.02]'
                      : 'bg-white/[0.04] text-white/50 hover:text-white hover:bg-white/10 border border-white/[0.05]'
                  }`}
                >
                  {light}
                </button>
              )
            })}
          </div>
        </div>
      </div>

      {/* Enhanced Output */}
      {enhancedText && (
        <div className="p-3 rounded-2xl bg-amber-500/5 border border-amber-500/20 mb-3 text-xs text-white/90 leading-relaxed font-mono">
          <p className="text-[9px] uppercase font-bold tracking-widest text-amber-400 mb-1">Synthesized Prompt Output:</p>
          <p className="line-clamp-4">{enhancedText}</p>
        </div>
      )}

      {/* Action Button */}
      <button
        onClick={handleEnhance}
        disabled={isEnhancing}
        className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-black flex items-center justify-center gap-2 shadow-lg shadow-amber-500/20 active:scale-[0.98] transition-all disabled:opacity-50"
      >
        {isEnhancing ? (
          <>
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
            Synthesizing Prompt...
          </>
        ) : (
          <>
            <Zap className="w-3.5 h-3.5 fill-black" />
            Enhance & Output Prompt
          </>
        )}
      </button>

      <Handle type="source" position={Position.Bottom} className="!w-3.5 !h-3.5 !bg-amber-500 !border-2 !border-[#0c0e14]" />
    </div>
  )
}

export const PromptEnhancerNode = memo(PromptEnhancerNodeComponent)
