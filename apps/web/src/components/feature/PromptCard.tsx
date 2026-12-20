import {
  Dice5,
  Dices,
  Globe,
  Loader2,
  RotateCcw,
  Sparkles,
  Wand2,
  X,
} from 'lucide-react'
import { useCallback, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Slider } from '@/components/ui/slider'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  ASPECT_RATIOS,
  type AspectRatio,
  STYLE_PRESETS,
  type StylePreset,
} from '@/lib/constants'

interface PromptCardProps {
  prompt: string
  negativePrompt: string
  steps: number
  width: number
  height: number
  selectedRatio: string
  uhd: boolean
  loading: boolean
  setPrompt: (v: string) => void
  setNegativePrompt: (v: string) => void
  setSteps: (v: number) => void
  setWidth: (v: number) => void
  setHeight: (v: number) => void
  handleRatioSelect: (ratio: AspectRatio) => void
  handleUhdToggle: (enabled: boolean) => void
  handleGenerate: () => void
  // Seed & Guidance props
  seed?: number
  setSeed?: (v: number) => void
  isRandomSeed?: boolean
  setIsRandomSeed?: (v: boolean) => void
  handleRandomizeSeed?: () => number
  handleRandomizePrompt?: () => void
  guidanceScale?: number
  setGuidanceScale?: (v: number) => void
  // Prompt optimization/translation
  onOptimize?: () => void
  onTranslate?: () => void
  isOptimizing?: boolean
  isTranslating?: boolean
}

export function PromptCard({
  prompt,
  negativePrompt,
  steps,
  width,
  height,
  selectedRatio,
  uhd,
  loading,
  setPrompt,
  setNegativePrompt,
  setSteps,
  setWidth,
  setHeight,
  handleRatioSelect,
  handleUhdToggle,
  handleGenerate,
  seed = 42,
  setSeed,
  isRandomSeed = true,
  setIsRandomSeed,
  handleRandomizeSeed,
  handleRandomizePrompt,
  guidanceScale = 7.5,
  setGuidanceScale,
  onOptimize,
  onTranslate,
  isOptimizing = false,
  isTranslating = false,
}: PromptCardProps) {
  const { t } = useTranslation()
  const isProcessing = isOptimizing || isTranslating

  // Keyboard shortcut Ctrl+Enter or Cmd+Enter to generate
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        if (!loading && prompt.trim()) {
          e.preventDefault()
          handleGenerate()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [loading, prompt, handleGenerate])

  // Style Preset toggler
  const toggleStylePreset = useCallback(
    (preset: StylePreset) => {
      if (prompt.includes(preset.suffix)) {
        // Remove suffix
        const updated = prompt.replace(preset.suffix, '').trim()
        setPrompt(updated)
      } else {
        // Append suffix
        const cleaned = prompt.trim()
        setPrompt(cleaned ? `${cleaned}${preset.suffix}` : preset.label + preset.suffix)
      }
    },
    [prompt, setPrompt]
  )

  return (
    <Card className="bg-zinc-900/60 backdrop-blur-xl border-zinc-800/80 shadow-2xl shadow-orange-500/5 transition-all">
      <CardContent className="p-5 space-y-5">
        {/* Style Presets Pills */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-orange-400" />
              Creative Style Presets
            </span>
            {handleRandomizePrompt && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleRandomizePrompt}
                className="h-6 px-2 text-xs text-orange-400 hover:text-orange-300 hover:bg-orange-500/10"
              >
                <Dices className="w-3.5 h-3.5 mr-1" />
                Inspire Me
              </Button>
            )}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {STYLE_PRESETS.map((preset) => {
              const isActive = prompt.includes(preset.suffix)
              return (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() => toggleStylePreset(preset)}
                  className={`text-xs px-2.5 py-1 rounded-full border transition-all ${
                    isActive
                      ? 'bg-orange-500/20 border-orange-500 text-orange-300 shadow-sm shadow-orange-500/30 font-medium'
                      : 'bg-zinc-950/60 border-zinc-800 text-zinc-400 hover:border-zinc-700 hover:text-zinc-200'
                  }`}
                >
                  {preset.label}
                  {isActive && <span className="ml-1 text-[10px]">✓</span>}
                </button>
              )
            })}
          </div>
        </div>

        {/* Prompt Input Box */}
        <div>
          <div className="flex items-center justify-between mb-2">
            <Label className="text-zinc-200 text-sm font-medium">{t('prompt.title')}</Label>
            <div className="flex items-center gap-1">
              {prompt && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setPrompt('')}
                  className="h-7 px-2 text-zinc-500 hover:text-zinc-300 hover:bg-zinc-800/50"
                  title="Clear Prompt"
                >
                  <X className="w-3.5 h-3.5" />
                  <span className="ml-1 text-xs">Clear</span>
                </Button>
              )}
              {onTranslate && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onTranslate}
                  disabled={isProcessing || !prompt.trim()}
                  className="h-7 px-2 text-zinc-400 hover:text-blue-400 hover:bg-blue-500/10"
                  title={t('prompt.translateToEnglish')}
                >
                  {isTranslating ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Globe className="w-4 h-4" />
                  )}
                  <span className="ml-1 text-xs">{t('prompt.translate')}</span>
                </Button>
              )}
              {onOptimize && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={onOptimize}
                  disabled={isProcessing || !prompt.trim()}
                  className="h-7 px-2 text-zinc-400 hover:text-purple-400 hover:bg-purple-500/10"
                  title={t('prompt.optimizePrompt')}
                >
                  {isOptimizing ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Wand2 className="w-4 h-4" />
                  )}
                  <span className="ml-1 text-xs">{t('prompt.optimize')}</span>
                </Button>
              )}
            </div>
          </div>
          <Textarea
            rows={5}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder={t('prompt.placeholder')}
            className="bg-zinc-950/80 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 resize-none overflow-y-auto leading-relaxed focus-visible:ring-1 focus-visible:ring-orange-500/50"
          />
          <div className="flex justify-between items-center text-[11px] text-zinc-500 mt-1 px-1">
            <span>Pro tip: Press <kbd className="px-1.5 py-0.5 rounded bg-zinc-800 text-zinc-300 font-mono text-[10px]">Ctrl+Enter</kbd> to generate</span>
            <span>{prompt.length} chars</span>
          </div>
        </div>

        {/* Advanced Settings Accordion */}
        <Accordion type="single" collapsible>
          <AccordionItem value="advanced" className="border-zinc-800/80">
            <AccordionTrigger className="text-zinc-400 text-sm hover:no-underline py-2 hover:text-zinc-200">
              {t('prompt.advancedSettings')}
            </AccordionTrigger>
            <AccordionContent>
              <div className="space-y-4 pt-2">
                {/* Negative Prompt */}
                <div>
                  <Label className="text-zinc-400 text-xs">{t('prompt.negativePrompt')}</Label>
                  <Textarea
                    rows={2}
                    value={negativePrompt}
                    onChange={(e) => setNegativePrompt(e.target.value)}
                    placeholder="blurry, bad anatomy, low quality, deformed, extra limbs..."
                    className="mt-1 bg-zinc-950/80 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 resize-none text-xs"
                  />
                </div>

                {/* Seed Controls */}
                <div className="p-3 rounded-lg bg-zinc-950/50 border border-zinc-800/60 space-y-2">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-300 text-xs font-medium flex items-center gap-1.5">
                      <Dice5 className="w-3.5 h-3.5 text-orange-400" />
                      Seed Control
                    </Label>
                    <div className="flex items-center gap-2">
                      <Label htmlFor="random-seed" className="text-zinc-400 text-xs cursor-pointer">
                        {isRandomSeed ? 'Randomized' : 'Locked'}
                      </Label>
                      <Switch
                        id="random-seed"
                        checked={!isRandomSeed}
                        onCheckedChange={(checked) => setIsRandomSeed?.(!checked)}
                      />
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <Input
                      type="number"
                      value={seed}
                      disabled={isRandomSeed}
                      onChange={(e) => setSeed?.(Number.parseInt(e.target.value, 10) || 0)}
                      className="bg-zinc-900 border-zinc-800 text-zinc-200 text-xs font-mono h-8"
                      placeholder="Seed number"
                    />
                    {handleRandomizeSeed && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={handleRandomizeSeed}
                        className="h-8 border-zinc-800 bg-zinc-900 hover:bg-zinc-800 text-zinc-300 text-xs shrink-0"
                        title="Generate new random seed"
                      >
                        <Dices className="w-3.5 h-3.5 mr-1" />
                        Roll
                      </Button>
                    )}
                  </div>
                </div>

                {/* Inference Steps & CFG Guidance Scale */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label className="text-zinc-400 text-xs flex items-center justify-between">
                      <span className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSteps(9)}
                          title="Reset to 9"
                          className="hover:text-orange-400 transition-colors"
                        >
                          <RotateCcw className="w-3 h-3" />
                        </button>
                        {t('prompt.inferenceStepsLabel')}
                      </span>
                      <span className="text-orange-400 font-mono">{steps}</span>
                    </Label>
                    <Slider
                      value={[steps]}
                      onValueChange={(v) => setSteps(v[0])}
                      min={1}
                      max={50}
                      step={1}
                      className="mt-2"
                    />
                  </div>

                  {setGuidanceScale && (
                    <div>
                      <Label className="text-zinc-400 text-xs flex items-center justify-between">
                        <span className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => setGuidanceScale(7.5)}
                            title="Reset to 7.5"
                            className="hover:text-orange-400 transition-colors"
                          >
                            <RotateCcw className="w-3 h-3" />
                          </button>
                          CFG Guidance Scale
                        </span>
                        <span className="text-orange-400 font-mono">{guidanceScale.toFixed(1)}</span>
                      </Label>
                      <Slider
                        value={[guidanceScale]}
                        onValueChange={(v) => setGuidanceScale(v[0])}
                        min={1}
                        max={20}
                        step={0.5}
                        className="mt-2"
                      />
                    </div>
                  )}
                </div>
              </div>
            </AccordionContent>
          </AccordionItem>
        </Accordion>

        {/* Aspect Ratio Selector */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <Label className="text-zinc-200 text-sm font-medium">{t('prompt.aspectRatio')}</Label>
            <div className="flex items-center gap-2">
              <Label htmlFor="uhd" className="text-zinc-400 text-xs cursor-pointer">
                {t('prompt.uhd2k')}
              </Label>
              <Switch
                id="uhd"
                checked={uhd}
                onCheckedChange={handleUhdToggle}
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            {ASPECT_RATIOS.map((ratio) => {
              const Icon = ratio.icon
              const isSelected = selectedRatio === ratio.label
              return (
                <button
                  type="button"
                  key={ratio.label}
                  onClick={() => handleRatioSelect(ratio)}
                  className={`flex flex-1 min-w-[70px] flex-col items-center gap-1.5 px-3 py-2.5 rounded-xl border transition-all ${
                    isSelected
                      ? 'bg-orange-500/15 border-orange-500 text-orange-400 shadow-md shadow-orange-500/10'
                      : 'bg-zinc-950/60 border-zinc-800/80 text-zinc-400 hover:border-zinc-700 hover:text-zinc-300'
                  }`}
                >
                  <Icon className="w-4 h-4" />
                  <span className="text-xs font-semibold">{ratio.label}</span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Dimensions Slider */}
        <div className="grid grid-cols-2 gap-4">
          <div>
            <Label className="text-zinc-400 text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const ratio = ASPECT_RATIOS.find((r) => r.label === selectedRatio)
                    if (ratio) setWidth(uhd ? ratio.presets[1].w : ratio.presets[0].w)
                  }}
                  title="Reset width"
                  className="hover:text-orange-400 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                {t('prompt.widthLabel')}
              </span>
              <span className="text-orange-400 font-mono">{width}px</span>
            </Label>
            <Slider
              value={[width]}
              onValueChange={(v) => setWidth(v[0])}
              min={512}
              max={2048}
              step={64}
              className="mt-2"
            />
          </div>
          <div>
            <Label className="text-zinc-400 text-xs flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    const ratio = ASPECT_RATIOS.find((r) => r.label === selectedRatio)
                    if (ratio) setHeight(uhd ? ratio.presets[1].h : ratio.presets[0].h)
                  }}
                  title="Reset height"
                  className="hover:text-orange-400 transition-colors"
                >
                  <RotateCcw className="w-3 h-3" />
                </button>
                {t('prompt.heightLabel')}
              </span>
              <span className="text-orange-400 font-mono">{height}px</span>
            </Label>
            <Slider
              value={[height]}
              onValueChange={(v) => setHeight(v[0])}
              min={512}
              max={2048}
              step={64}
              className="mt-2"
            />
          </div>
        </div>

        {/* Generate Button */}
        <Button
          onClick={handleGenerate}
          disabled={loading || !prompt.trim()}
          className="w-full bg-gradient-to-r from-orange-500 to-amber-500 hover:from-orange-600 hover:to-amber-600 text-white font-semibold h-13 text-base shadow-lg shadow-orange-500/25 transition-all duration-300 disabled:opacity-50 disabled:shadow-none hover:translate-y-[-1px] active:translate-y-[0px] rounded-xl"
        >
          {loading ? (
            <>
              <Loader2 className="w-5 h-5 mr-2 animate-spin" />
              <span>{t('prompt.generating')}</span>
            </>
          ) : (
            <>
              <Sparkles className="w-5 h-5 mr-2 text-white/90" />
              <span>{t('prompt.generate')}</span>
            </>
          )}
        </Button>
      </CardContent>
    </Card>
  )
}
