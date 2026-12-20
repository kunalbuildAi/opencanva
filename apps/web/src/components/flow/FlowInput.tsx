import { Globe, ImageIcon, Loader2, RefreshCw, Sparkles, Wand2, Zap } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ASPECT_RATIOS } from '@/lib/constants'
import { type ConfigData, useFlowStore } from '@/stores/flowStore'

const STORAGE_KEY = 'zenith-flow-input-config'

interface InputConfig {
  aspectRatioIndex: number
  resolutionIndex: number
  batchCount: number
  seed: number
}

function loadInputConfig(): InputConfig {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    if (stored) {
      return JSON.parse(stored)
    }
  } catch {
    // Ignore parse errors
  }
  return {
    aspectRatioIndex: 0,
    resolutionIndex: 0,
    batchCount: 2,
    seed: Math.floor(Math.random() * 100000),
  }
}

function saveInputConfig(config: InputConfig) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Ignore storage errors
  }
}

interface FlowInputProps {
  providerLabel: string
  // Prompt optimization/translation
  onOptimize?: (prompt: string) => Promise<string | null>
  onTranslate?: (prompt: string) => Promise<string | null>
  isOptimizing?: boolean
  isTranslating?: boolean
}

export function FlowInput({
  providerLabel,
  onOptimize,
  onTranslate,
  isOptimizing = false,
  isTranslating = false,
}: FlowInputProps) {
  const { t } = useTranslation()
  const isProcessing = isOptimizing || isTranslating

  // Load initial config from localStorage
  const initialConfig = loadInputConfig()
  const [aspectRatioIndex, setAspectRatioIndex] = useState(initialConfig.aspectRatioIndex)
  const [resolutionIndex, setResolutionIndex] = useState(initialConfig.resolutionIndex)
  const [prompt, setPrompt] = useState('')
  const [batchCount, setBatchCount] = useState(initialConfig.batchCount)
  const [seed, setSeed] = useState(initialConfig.seed)
  const textareaRef = useRef<HTMLTextAreaElement>(null)

  // Save config to localStorage when it changes
  useEffect(() => {
    saveInputConfig({ aspectRatioIndex, resolutionIndex, batchCount, seed })
  }, [aspectRatioIndex, resolutionIndex, batchCount, seed])

  // Flow store
  const setPreviewConfig = useFlowStore((s) => s.setPreviewConfig)
  const confirmConfig = useFlowStore((s) => s.confirmConfig)
  const editingConfigId = useFlowStore((s) => s.editingConfigId)
  const isEditingModified = useFlowStore((s) => s.isEditingModified)
  const setEditingModified = useFlowStore((s) => s.setEditingModified)
  const clearEditing = useFlowStore((s) => s.clearEditing)

  const currentAspectRatio = ASPECT_RATIOS[aspectRatioIndex]
  const currentResolution = currentAspectRatio.presets[resolutionIndex]

  // Update preview when config changes
  useEffect(() => {
    // // If editing mode and not modified, don't show preview
    // if (editingConfigId && !isEditingModified) {
    //   setPreviewConfig(null)
    //   return
    // }

    // If there's content, show preview
    if (prompt.trim()) {
      setPreviewConfig({
        prompt: prompt.trim(),
        width: currentResolution.w,
        height: currentResolution.h,
        batchCount,
        seed,
      })
    } else {
      setPreviewConfig(null)
    }
  }, [prompt, currentResolution.w, currentResolution.h, batchCount, seed, setPreviewConfig])

  // Handle input change
  const handleInputChange = (value: string) => {
    setPrompt(value)

    // If editing mode, mark as modified
    if (editingConfigId) {
      setEditingModified(true)
    }
  }

  // Load config from editing
  const loadConfig = useCallback((config: ConfigData) => {
    setPrompt(config.prompt)
    setSeed(config.seed)
    setBatchCount(config.batchCount)

    // Find matching aspect ratio and resolution
    for (let i = 0; i < ASPECT_RATIOS.length; i++) {
      const ratio = ASPECT_RATIOS[i]
      for (let j = 0; j < ratio.presets.length; j++) {
        if (ratio.presets[j].w === config.width && ratio.presets[j].h === config.height) {
          setAspectRatioIndex(i)
          setResolutionIndex(j)
          break
        }
      }
    }

    textareaRef.current?.focus()
  }, [])

  // Expose loadConfig for external use
  useEffect(() => {
    // Listen for config load events
    const unsubscribe = useFlowStore.subscribe(
      (state) => state.editingConfigId,
      (editingId, prevEditingId) => {
        if (editingId && editingId !== prevEditingId) {
          const config = useFlowStore.getState().configNodes.find((n) => n.id === editingId)
          if (config) {
            loadConfig(config.data)
          }
        }
      }
    )
    return unsubscribe
  }, [loadConfig])

  // Handle submit
  const handleSubmit = useCallback(() => {
    if (!prompt.trim()) return

    const newConfigId = confirmConfig()
    if (newConfigId) {
      // Reset form
      setPrompt('')
      setSeed(Math.floor(Math.random() * 100000))
      clearEditing()
    }
  }, [prompt, confirmConfig, clearEditing])

  // Handle key down
  const handleKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
      if (e.key === 'Enter') {
        if (e.shiftKey) {
          // Shift+Enter: new line (default behavior)
          return
        }
        // Enter: submit
        e.preventDefault()
        handleSubmit()
      }
    },
    [handleSubmit]
  )

  const cycleAspectRatio = () => {
    setAspectRatioIndex((prev) => (prev + 1) % ASPECT_RATIOS.length)
  }

  const cycleResolution = () => {
    setResolutionIndex((prev) => (prev + 1) % 2)
  }

  const cycleBatchCount = () => {
    setBatchCount((prev) => (prev % 4) + 1)
  }

  const randomizeSeed = () => {
    setSeed(Math.floor(Math.random() * 100000))
  }

  const handleOptimize = async () => {
    if (!onOptimize || !prompt.trim() || isProcessing) return
    const optimized = await onOptimize(prompt)
    if (optimized) setPrompt(optimized)
  }

  const handleTranslate = async () => {
    if (!onTranslate || !prompt.trim() || isProcessing) return
    const translated = await onTranslate(prompt)
    if (translated) setPrompt(translated)
  }

  return (
    <div className="fixed bottom-8 left-1/2 -translate-x-1/2 w-full max-w-2xl px-4 z-50 flex items-end gap-3 select-none">
      <div className="flex-1 bg-[#0d0f17]/95 backdrop-blur-2xl border border-white/[0.1] rounded-3xl p-4 shadow-[0_25px_60px_-15px_rgba(0,0,0,0.9)] flex flex-col gap-3 relative transition-all focus-within:border-amber-500/50 focus-within:shadow-[0_0_35px_rgba(245,158,11,0.25)]">
        {/* Editing indicator */}
        {editingConfigId && (
          <div className="absolute -top-9 left-4 flex items-center gap-2 px-3.5 py-1 rounded-t-xl bg-amber-950/80 border border-amber-500/40 border-b-0 backdrop-blur-md shadow-sm">
            <span className="text-xs text-amber-200 font-medium">
              {t('flow.editingConfig', { configId: editingConfigId })}
              {isEditingModified && (
                <span className="text-amber-400 ml-2 font-semibold">• {t('flow.modified')}</span>
              )}
            </span>
            <button
              type="button"
              onClick={() => {
                clearEditing()
                setPrompt('')
              }}
              className="ml-1 text-zinc-400 hover:text-white font-bold text-xs cursor-pointer"
            >
              {t('common.cancel')}
            </button>
          </div>
        )}

        {/* Row 1: Badges */}
        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={cycleAspectRatio}
            className="bg-white/[0.04] text-zinc-300 hover:text-white hover:bg-white/[0.08] border border-white/[0.08] rounded-full px-3 py-1 text-xs font-mono font-medium cursor-pointer transition-colors"
          >
            ⊞ {currentAspectRatio.label}
          </button>
          <button
            type="button"
            onClick={cycleResolution}
            className="bg-white/[0.04] text-zinc-300 hover:text-white hover:bg-white/[0.08] border border-white/[0.08] rounded-full px-3 py-1 text-xs font-mono font-medium cursor-pointer transition-colors"
          >
            {currentResolution.w >= 2048 || currentResolution.h >= 2048 ? '2K UHD' : '1K Standard'}
          </button>
          <button
            type="button"
            className="bg-white/[0.04] text-zinc-300 hover:text-white hover:bg-white/[0.08] border border-white/[0.08] rounded-full px-3 py-1 text-xs font-mono font-medium cursor-pointer flex items-center gap-1 transition-colors"
            onClick={randomizeSeed}
          >
            <span className="tabular-nums">Seed: {seed}</span>
            <RefreshCw size={11} className="ml-1 text-zinc-500 hover:text-amber-400" />
          </button>
        </div>

        {/* Row 2: Input */}
        <div className="relative">
          <textarea
            ref={textareaRef}
            placeholder={t('flow.inputPlaceholder')}
            value={prompt}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            rows={2}
            className="w-full bg-transparent text-zinc-100 placeholder:text-zinc-500 focus:outline-none text-sm sm:text-base py-1 resize-none pr-16 leading-relaxed font-sans"
          />
          {/* Optimize/Translate buttons */}
          {(onOptimize || onTranslate) && (
            <div className="absolute right-0 top-0 flex items-center gap-1">
              {onTranslate && (
                <button
                  type="button"
                  onClick={handleTranslate}
                  disabled={isProcessing || !prompt.trim()}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-amber-300 hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title={t('prompt.translate')}
                >
                  {isTranslating ? (
                    <Loader2 size={15} className="animate-spin text-amber-400" />
                  ) : (
                    <Globe size={15} />
                  )}
                </button>
              )}
              {onOptimize && (
                <button
                  type="button"
                  onClick={handleOptimize}
                  disabled={isProcessing || !prompt.trim()}
                  className="p-1.5 rounded-full text-zinc-400 hover:text-amber-300 hover:bg-white/[0.08] disabled:opacity-30 disabled:cursor-not-allowed transition-colors cursor-pointer"
                  title={t('prompt.optimize')}
                >
                  {isOptimizing ? (
                    <Loader2 size={15} className="animate-spin text-amber-400" />
                  ) : (
                    <Wand2 size={15} />
                  )}
                </button>
              )}
            </div>
          )}
        </div>

        {/* Row 3: Model & Controls */}
        <div className="flex justify-between items-center pt-2 border-t border-white/[0.06]">
          <div className="flex items-center gap-2 bg-white/[0.03] rounded-full pl-2.5 pr-3 py-1 border border-white/[0.06]">
            <div className="flex items-center gap-1.5 text-xs text-zinc-300">
              <ImageIcon size={13} className="text-zinc-500" />
              <span className="text-zinc-400 font-medium">{t('flow.imageGenMode')}</span>
              <span className="h-3 w-px bg-white/[0.1] mx-0.5" />
              <Sparkles size={13} className="text-amber-400" />
              <span className="font-semibold text-zinc-200">{providerLabel}</span>
            </div>
          </div>

          <button
            type="button"
            onClick={cycleBatchCount}
            className="flex items-center justify-center bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] rounded-full px-3 py-1 text-xs font-mono font-bold text-zinc-200 cursor-pointer transition-colors"
          >
            Batch x{batchCount}
          </button>
        </div>
      </div>

      {/* Floating Action Button */}
      <button
        type="button"
        onClick={handleSubmit}
        disabled={!prompt.trim()}
        className="h-14 w-14 bg-gradient-to-br from-amber-500 to-amber-600 rounded-full flex items-center justify-center shadow-[0_4px_20px_rgba(245,158,11,0.38)] hover:from-amber-400 hover:to-amber-500 hover:scale-105 active:scale-95 transition-all disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:scale-100 text-black cursor-pointer flex-shrink-0"
        title="Synthesize batch"
      >
        <Zap className="fill-black text-black" size={20} />
      </button>
    </div>
  )
}

export default FlowInput
