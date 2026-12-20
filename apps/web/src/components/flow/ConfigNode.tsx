import { Handle, type NodeProps, Position } from '@xyflow/react'
import { ImageIcon, Settings } from 'lucide-react'
import { memo } from 'react'
import { useTranslation } from 'react-i18next'
import type { ConfigData } from '@/stores/flowStore'

interface ConfigNodeProps extends NodeProps {
  data: ConfigData
}

function ConfigNodeComponent({ data, selected }: ConfigNodeProps) {
  const { t } = useTranslation()
  const { prompt, width, height, batchCount, seed, isPreview } = data

  // Truncate displayed prompt
  const displayPrompt = prompt.length > 80 ? `${prompt.slice(0, 80)}...` : prompt

  return (
    <div
      className={`
        relative rounded-2xl p-4 w-[310px] transition-all duration-200
        ${
          isPreview
            ? 'bg-amber-950/20 border-2 border-dashed border-amber-400/60 shadow-[0_0_25px_rgba(245,158,11,0.15)]'
            : 'bg-[#0d0f17]/95 border border-white/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.6)]'
        }
        ${selected && !isPreview ? 'ring-2 ring-amber-500 shadow-[0_0_25px_rgba(245,158,11,0.35)]' : ''}
        hover:border-amber-400/40
      `}
      style={{ backdropFilter: 'blur(16px)' }}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!w-3 !h-3 !bg-amber-500 !border-2 !border-[#0d0f17] !shadow-[0_0_8px_#f59e0b]"
      />

      {/* Preview badge */}
      {isPreview && (
        <div className="absolute -top-3 left-4 px-2.5 py-0.5 bg-amber-500/20 border border-amber-500/40 rounded-full shadow-sm">
          <span className="text-[10px] text-amber-300 font-bold uppercase tracking-wider">✦ {t('flow.preview')}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-2 mb-2.5">
        <div className="w-7 h-7 rounded-lg bg-amber-500/10 border border-amber-500/20 flex items-center justify-center">
          <Settings size={14} className="text-amber-400" />
        </div>
        <span className="text-xs text-zinc-300 font-semibold">{t('flow.config')}</span>
        <div className="flex-1" />
        <div className="flex items-center gap-1 px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.06] text-[10px] text-zinc-300 font-medium">
          <ImageIcon size={11} className="text-zinc-400" />
          <span>Batch x{batchCount}</span>
        </div>
      </div>

      {/* Prompt */}
      <div className="mb-3">
        <p className="text-xs text-zinc-200 font-medium leading-relaxed whitespace-pre-wrap break-words">
          {displayPrompt || <span className="text-zinc-500 italic">{t('flow.enterPrompt')}</span>}
        </p>
      </div>

      {/* Config details */}
      <div className="flex items-center gap-2 flex-wrap">
        <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] text-zinc-300 font-mono">
          {width}×{height}
        </span>
        <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[10px] text-zinc-300 font-mono">
          Seed: {seed}
        </span>
      </div>

      {/* Bottom handle - only for confirmed nodes */}
      {!isPreview && (
        <Handle
          type="source"
          position={Position.Bottom}
          className="!w-3 !h-3 !bg-amber-500 !border-2 !border-[#0d0f17] !shadow-[0_0_8px_#f59e0b]"
        />
      )}

      {/* Double-click hint on hover */}
      {!isPreview && (
        <div className="absolute inset-0 rounded-2xl bg-black/40 backdrop-blur-[2px] opacity-0 hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
          <span className="text-xs text-zinc-100 font-semibold bg-white/[0.1] border border-white/[0.15] px-3 py-1 rounded-full shadow-md backdrop-blur-md">
            {t('flow.doubleClickEdit')}
          </span>
        </div>
      )}
    </div>
  )
}

export const ConfigNode = memo(ConfigNodeComponent)
export default ConfigNode
