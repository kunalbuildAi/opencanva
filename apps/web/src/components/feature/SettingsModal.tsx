import { DEFAULT_OPTIMIZE_SYSTEM_PROMPT, type ModelConfig } from '@z-image/shared'
import { Check, ExternalLink, Key, Languages, Loader2, RefreshCw, RotateCcw, Settings, Sparkles, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { fetchOpenAIModels } from '@/lib/api'
import {
  getLLMModels,
  LLM_PROVIDER_OPTIONS,
  type LLMProviderType,
  type LLMSettings,
  PROVIDER_CONFIGS,
  PROVIDER_OPTIONS,
  type ProviderType,
} from '@/lib/constants'
import { getTokenStats, parseTokens } from '@/lib/tokenRotation'
import {
  type CreditState,
  getCredits,
  isByokActive,
  subscribeCredits,
} from '@/lib/creditStore'
import {
  isWatermarkEnabled,
  setWatermarkEnabled,
  subscribeWatermark,
} from '@/lib/watermark'
import { loadAllTokens } from '@/lib/crypto'

const SETTINGS_TAB_KEY = 'zenith-settings-tab'

type TabType = 'api' | 'optimize' | 'translate'

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
  provider: ProviderType
  initialConfigProvider?: ProviderType
  model: string
  currentToken: string
  availableModels: ModelConfig[]
  setProvider: (provider: ProviderType) => void
  setModel: (model: string) => void
  saveToken: (provider: ProviderType, token: string) => void
  llmSettings: LLMSettings
  setLLMProvider: (provider: LLMProviderType) => void
  setLLMModel: (model: string) => void
  setTranslateProvider: (provider: LLMProviderType) => void
  setTranslateModel: (model: string) => void
  setAutoTranslate: (enabled: boolean) => void
  setCustomSystemPrompt: (prompt: string) => void
  setCustomOptimizeConfig: (
    config: Partial<{ baseUrl: string; apiKey: string; model: string }>
  ) => void
  setCustomTranslateConfig: (
    config: Partial<{ baseUrl: string; apiKey: string; model: string }>
  ) => void
}

export function SettingsModal({
  isOpen,
  onClose,
  provider,
  initialConfigProvider,
  model,
  currentToken,
  availableModels,
  setProvider,
  setModel,
  saveToken,
  llmSettings,
  setLLMProvider,
  setLLMModel,
  setTranslateProvider,
  setTranslateModel,
  setAutoTranslate,
  setCustomSystemPrompt,
  setCustomOptimizeConfig,
  setCustomTranslateConfig,
}: SettingsModalProps) {
  const { t } = useTranslation()
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const saved = localStorage.getItem(SETTINGS_TAB_KEY)
    return (saved as TabType) || 'api'
  })

  // Selected provider in BYOK credentials manager
  const [byokProvider, setByokProvider] = useState<ProviderType>(() => {
    return initialConfigProvider || (provider === 'cloudflare' ? 'cloudflare' : 'cloudflare')
  })

  // All tokens loaded from encrypted store
  const [allTokens, setAllTokens] = useState<Record<string, string>>({})

  // Daily Free Credits & BYOK Tracking
  const [credits, setCredits] = useState<CreditState>(getCredits)
  useEffect(() => {
    return subscribeCredits(setCredits)
  }, [])
  const isCurrentByok = isByokActive(provider, currentToken)

  // Pixza Watermark Setting
  const [watermark, setWatermark] = useState<boolean>(isWatermarkEnabled)
  useEffect(() => {
    return subscribeWatermark(setWatermark)
  }, [])
  const handleToggleWatermark = (checked: boolean) => {
    setWatermark(checked)
    setWatermarkEnabled(checked)
  }

  // Cloudflare Account ID & API Token state
  const [cfAccountId, setCfAccountId] = useState(() => {
    if (typeof localStorage !== 'undefined') {
      const stored = localStorage.getItem('cfAccountId')
      if (stored) return stored
    }
    if (provider === 'cloudflare' && currentToken.includes(':')) {
      return currentToken.split(':')[0]
    }
    return ''
  })

  const [cfApiToken, setCfApiToken] = useState(() => {
    if (provider === 'cloudflare') {
      if (currentToken.includes(':')) {
        return currentToken.split(':').slice(1).join(':')
      }
      return currentToken
    }
    return ''
  })

  // Fal.ai API Key state
  const [falToken, setFalToken] = useState(() => {
    if (provider === 'fal') return currentToken
    return ''
  })

  // Load all tokens whenever modal opens
  useEffect(() => {
    if (isOpen) {
      if (initialConfigProvider) {
        setByokProvider(initialConfigProvider)
      }
      loadAllTokens().then((toks) => {
        setAllTokens(toks)
        if (toks.fal) setFalToken(toks.fal)
        const cf = toks.cloudflare || (provider === 'cloudflare' ? currentToken : '')
        if (cf.includes(':')) {
          const [acc, ...rest] = cf.split(':')
          if (acc) setCfAccountId(acc)
          setCfApiToken(rest.join(':'))
        } else {
          const savedAcc = (typeof localStorage !== 'undefined' && localStorage.getItem('cfAccountId')) || ''
          if (savedAcc) setCfAccountId(savedAcc)
          if (cf) setCfApiToken(cf)
        }
      })
    }
  }, [isOpen, initialConfigProvider, provider, currentToken])

  const handleCfChange = (acc: string, key: string) => {
    setCfAccountId(acc)
    setCfApiToken(key)
    if (typeof localStorage !== 'undefined') {
      if (acc.trim()) {
        localStorage.setItem('cfAccountId', acc.trim())
      } else {
        localStorage.removeItem('cfAccountId')
      }
    }
    const combined = acc.trim() && key.trim() ? `${acc.trim()}:${key.trim()}` : (key.trim() || '')
    saveToken('cloudflare', combined)
    setAllTokens((prev) => ({ ...prev, cloudflare: combined }))
  }

  const handleSaveCfCredentials = () => {
    const acc = cfAccountId.trim()
    const key = cfApiToken.trim()
    if (!acc && !key) {
      handleCfChange('', '')
      toast.info('Cloudflare credentials cleared')
      return
    }
    if (!acc) {
      toast.error('Please enter your Cloudflare Account ID')
      return
    }
    if (!key) {
      toast.error('Please enter your Cloudflare API Token')
      return
    }
    handleCfChange(acc, key)
    toast.success('Cloudflare Account ID & API Token saved!')
  }

  // Custom models state for optimize and translate
  const [optimizeCustomModels, setOptimizeCustomModels] = useState<Array<{ id: string }>>([])
  const [translateCustomModels, setTranslateCustomModels] = useState<Array<{ id: string }>>([])
  const [isLoadingOptimizeModels, setIsLoadingOptimizeModels] = useState(false)
  const [isLoadingTranslateModels, setIsLoadingTranslateModels] = useState(false)
  const [optimizeModelsError, setOptimizeModelsError] = useState<string | null>(null)
  const [translateModelsError, setTranslateModelsError] = useState<string | null>(null)

  // Persist tab selection
  useEffect(() => {
    localStorage.setItem(SETTINGS_TAB_KEY, activeTab)
  }, [activeTab])

  // Fetch custom models for optimize provider
  const fetchOptimizeModels = useCallback(async () => {
    const { baseUrl, apiKey } = llmSettings.customOptimizeConfig
    if (!baseUrl || !apiKey) {
      setOptimizeCustomModels([])
      return
    }

    setIsLoadingOptimizeModels(true)
    setOptimizeModelsError(null)

    try {
      const models = await fetchOpenAIModels(baseUrl, apiKey)
      const simplified = models.map((m) => ({ id: m.id }))
      setOptimizeCustomModels(simplified)
      if (simplified.length > 0 && !llmSettings.customOptimizeConfig.model) {
        setCustomOptimizeConfig({ model: simplified[0].id })
      }
    } catch (err) {
      setOptimizeModelsError(err instanceof Error ? err.message : 'Failed to fetch models')
      setOptimizeCustomModels([])
    }

    setIsLoadingOptimizeModels(false)
  }, [llmSettings.customOptimizeConfig, setCustomOptimizeConfig])

  // Fetch custom models for translate provider
  const fetchTranslateModels = useCallback(async () => {
    const { baseUrl, apiKey } = llmSettings.customTranslateConfig
    if (!baseUrl || !apiKey) {
      setTranslateCustomModels([])
      return
    }

    setIsLoadingTranslateModels(true)
    setTranslateModelsError(null)

    try {
      const models = await fetchOpenAIModels(baseUrl, apiKey)
      const simplified = models.map((m) => ({ id: m.id }))
      setTranslateCustomModels(simplified)
      if (simplified.length > 0 && !llmSettings.customTranslateConfig.model) {
        setCustomTranslateConfig({ model: simplified[0].id })
      }
    } catch (err) {
      setTranslateModelsError(err instanceof Error ? err.message : 'Failed to fetch models')
      setTranslateCustomModels([])
    }

    setIsLoadingTranslateModels(false)
  }, [llmSettings.customTranslateConfig, setCustomTranslateConfig])

  // Auto-fetch models when baseUrl and apiKey are filled
  useEffect(() => {
    if (llmSettings.llmProvider === 'custom') {
      const { baseUrl, apiKey } = llmSettings.customOptimizeConfig
      if (baseUrl && apiKey && optimizeCustomModels.length === 0 && !isLoadingOptimizeModels) {
        fetchOptimizeModels()
      }
    }
  }, [
    llmSettings.llmProvider,
    llmSettings.customOptimizeConfig,
    optimizeCustomModels.length,
    isLoadingOptimizeModels,
    fetchOptimizeModels,
  ])

  useEffect(() => {
    if (llmSettings.translateProvider === 'custom') {
      const { baseUrl, apiKey } = llmSettings.customTranslateConfig
      if (baseUrl && apiKey && translateCustomModels.length === 0 && !isLoadingTranslateModels) {
        fetchTranslateModels()
      }
    }
  }, [
    llmSettings.translateProvider,
    llmSettings.customTranslateConfig,
    translateCustomModels.length,
    isLoadingTranslateModels,
    fetchTranslateModels,
  ])

  // ChatGPT OAuth proxy state
  const [isTestingProxy, setIsTestingProxy] = useState(false)
  const [proxyStatus, setProxyStatus] = useState<{ success: boolean; message: string } | null>(null)

  const testProxyConnection = useCallback(async () => {
    setIsTestingProxy(true)
    setProxyStatus(null)
    try {
      const res = await fetch('http://127.0.0.1:10531/v1/models', { method: 'GET' })
      if (res.ok) {
        const data = await res.json()
        const modelCount = Array.isArray(data?.data) ? data.data.length : 'active'
        setProxyStatus({
          success: true,
          message: `Proxy online! Detected ${modelCount} models on port 10531.`,
        })
      } else {
        setProxyStatus({
          success: false,
          message: `Proxy returned status ${res.status}. If unauthorized, run "pnpm openai-oauth:login".`,
        })
      }
    } catch (_err) {
      setProxyStatus({
        success: false,
        message: 'Could not reach http://127.0.0.1:10531. Run "pnpm openai-oauth" in terminal to launch the proxy.',
      })
    } finally {
      setIsTestingProxy(false)
    }
  }, [])

  // API Config computed values
  const providerConfig = PROVIDER_CONFIGS[provider]
  const tokens = useMemo(() => parseTokens(currentToken), [currentToken])
  const stats = useMemo(() => getTokenStats(provider, tokens), [provider, tokens])
  const isConfigured = !providerConfig.requiresAuth || tokens.length > 0

  // LLM Config computed values
  const llmModels = getLLMModels(llmSettings.llmProvider)
  const translateModels = getLLMModels(llmSettings.translateProvider)
  const hasCustomPrompt = (llmSettings.customSystemPrompt ?? '').trim() !== ''

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-zinc-900 border border-zinc-800 rounded-xl w-full max-w-md mx-4 max-h-[80vh] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="flex justify-between items-center p-4 border-b border-zinc-800">
          <h2 className="text-zinc-100 font-medium">{t('apiConfig.settings')}</h2>
          <button type="button" onClick={onClose} className="text-zinc-500 hover:text-zinc-300">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b border-zinc-800">
          <button
            type="button"
            onClick={() => setActiveTab('api')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition-colors ${
              activeTab === 'api'
                ? 'text-orange-400 border-b-2 border-orange-400 bg-zinc-800/50'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>{t('apiConfig.title')}</span>
            {isConfigured && <span className="w-1.5 h-1.5 bg-green-500 rounded-full" />}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('optimize')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition-colors ${
              activeTab === 'optimize'
                ? 'text-orange-400 border-b-2 border-orange-400 bg-zinc-800/50'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Optimize</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('translate')}
            className={`flex-1 flex items-center justify-center gap-1.5 px-2 py-2.5 text-xs font-medium transition-colors ${
              activeTab === 'translate'
                ? 'text-orange-400 border-b-2 border-orange-400 bg-zinc-800/50'
                : 'text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/30'
            }`}
          >
            <Languages className="w-3.5 h-3.5" />
            <span>Translate</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="p-4 overflow-y-auto flex-1">
          {activeTab === 'api' && (
            <div className="space-y-4">
              {/* Daily Free Allowance & BYOK Card */}
              <div className="p-3.5 bg-gradient-to-br from-zinc-950 to-zinc-900 border border-zinc-800 rounded-xl space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-orange-500/10 border border-orange-500/20 flex items-center justify-center text-orange-400">
                      <Sparkles className="w-3.5 h-3.5" />
                    </div>
                    <div>
                      <span className="text-xs font-semibold text-zinc-100">Daily Free Quota</span>
                      <span className="ml-2 text-[10px] text-zinc-500 font-mono">100 / Day (00:00 UTC)</span>
                    </div>
                  </div>
                  {isCurrentByok ? (
                    <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-950/80 border border-emerald-700/60 text-emerald-400 rounded-full flex items-center gap-1">
                      <span className="w-1.5 h-1.5 bg-emerald-400 rounded-full animate-pulse" />
                      BYOK Active
                    </span>
                  ) : (
                    <span className="text-xs font-bold text-amber-400 font-mono">
                      {credits.remaining} / 100 Left
                    </span>
                  )}
                </div>

                {/* Progress bar */}
                <div className="w-full bg-zinc-800/80 h-1.5 rounded-full overflow-hidden">
                  <div
                    className={`h-full transition-all duration-300 ${
                      isCurrentByok
                        ? 'bg-emerald-500'
                        : credits.remaining > 20
                        ? 'bg-gradient-to-r from-orange-500 to-amber-400'
                        : 'bg-red-500'
                    }`}
                    style={{
                      width: isCurrentByok ? '100%' : `${(credits.remaining / 100) * 100}%`,
                    }}
                  />
                </div>

                <p className="text-[11px] text-zinc-400 leading-relaxed">
                  {isCurrentByok ? (
                    <span className="text-emerald-300">
                      ⚡ <strong>Bring-Your-Own-Key Active:</strong> Your personal credentials are active. Credit limits are bypassed with <strong>unlimited generations</strong>.
                    </span>
                  ) : (
                    <span>
                      Every user gets <strong>100 free generations daily</strong>. To unlock <strong>unlimited generations</strong>, configure your Cloudflare Account ID &amp; Key or Hugging Face token below.
                    </span>
                  )}
                </p>

                {/* Quick Jump Buttons */}
                <div className="flex flex-wrap items-center gap-1.5 pt-1.5 border-t border-zinc-800/80">
                  <span className="text-[10px] text-zinc-500 font-medium">Configure Keys:</span>
                  <button
                    type="button"
                    onClick={() => setByokProvider('cloudflare')}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md border flex items-center gap-1 transition-all ${
                      byokProvider === 'cloudflare'
                        ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                        : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-300'
                    }`}
                  >
                    <Sparkles className="w-3 h-3 text-orange-400" />
                    <span>⚡ Cloudflare ID &amp; Key</span>
                    {cfAccountId.trim() && cfApiToken.trim() ? (
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 ml-0.5" />
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-amber-400 ml-0.5" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setByokProvider('huggingface')}
                    className={`px-2 py-1 text-[11px] font-semibold rounded-md border flex items-center gap-1 transition-all ${
                      byokProvider === 'huggingface'
                        ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                        : 'bg-zinc-900 hover:bg-zinc-800 border-zinc-700/80 text-zinc-300'
                    }`}
                  >
                    <span>🤗 Hugging Face</span>
                  </button>
                </div>
              </div>

              {/* BYOK Provider Selector Pills */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label className="text-zinc-300 text-xs font-semibold flex items-center gap-1.5">
                    <Key className="w-3.5 h-3.5 text-orange-400" />
                    <span>BYOK Credentials &amp; API Keys</span>
                  </Label>
                  <span className="text-[10px] text-zinc-500">AES-256 Encrypted on Device</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {[
                    { id: 'fal', name: 'Fal.ai (OpenCanva)', badge: 'API Key (fal_sk_...)' },
                    { id: 'cloudflare', name: 'Cloudflare', badge: 'Account ID & Key' },
                    { id: 'huggingface', name: 'Hugging Face', badge: 'Free Space / BYOK' },
                    { id: 'openai-oauth', name: 'OpenAI OAuth', badge: 'ChatGPT Account' },
                    { id: 'gitee', name: 'Gitee AI', badge: 'API Token' },
                    { id: 'modelscope', name: 'ModelScope', badge: 'API Token' },
                  ].map((opt) => {
                    const isSelected = byokProvider === opt.id
                    const isReady =
                      opt.id === 'cloudflare'
                        ? Boolean(cfAccountId.trim() && cfApiToken.trim())
                        : opt.id === 'fal'
                        ? Boolean(falToken.trim() || allTokens.fal)
                        : opt.id === 'openai-oauth'
                        ? true
                        : Boolean(allTokens[opt.id] || (provider === opt.id && currentToken))

                    return (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setByokProvider(opt.id as ProviderType)}
                        className={`p-2 rounded-lg border text-left flex flex-col justify-between transition-all ${
                          isSelected
                            ? 'bg-zinc-800 border-orange-500 shadow-sm shadow-orange-500/10'
                            : 'bg-zinc-950/60 hover:bg-zinc-900 border-zinc-800 text-zinc-400'
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span
                            className={`text-[11px] font-semibold truncate ${
                              isSelected ? 'text-orange-400' : 'text-zinc-200'
                            }`}
                          >
                            {opt.name}
                          </span>
                          {isReady ? (
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" title="Configured" />
                          ) : (
                            <span className="w-1.5 h-1.5 rounded-full bg-zinc-600" title="Not configured" />
                          )}
                        </div>
                        <span className="text-[9px] text-zinc-500 mt-1 font-mono">{opt.badge}</span>
                      </button>
                    )
                  })}
                </div>
              </div>

              {/* BYOK Configuration Form for Selected Provider */}
              {byokProvider === 'fal' && (
                <div className="space-y-3.5 p-3.5 bg-gradient-to-br from-zinc-950 to-zinc-900 border border-orange-500/30 rounded-xl shadow-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-zinc-100">Fal.ai (OpenCanva AI Engine) API Key</h3>
                        <p className="text-[10px] text-zinc-400">
                          Ultra-fast FLUX.1 Turbo, Dev &amp; Pro &bull; fal_sk_... key
                        </p>
                      </div>
                    </div>
                    {falToken.trim() ? (
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-950/80 border border-emerald-700/60 text-emerald-400 rounded-full flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-400" />
                        Configured
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-950/60 border border-amber-800/60 text-amber-300 rounded-full">
                        Key Configured on Server
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-300 text-xs font-semibold">Fal.ai API Key</Label>
                      <a
                        href="https://fal.ai/dashboard/keys"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-orange-400 hover:underline flex items-center gap-1"
                      >
                        <span>Get Fal.ai Key</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <Input
                      type="password"
                      placeholder="fal_sk_..."
                      value={falToken}
                      onChange={(e) => {
                        setFalToken(e.target.value)
                        saveToken('fal', e.target.value)
                        setAllTokens((prev) => ({ ...prev, fal: e.target.value }))
                      }}
                      className="mt-1.5 bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600 font-mono text-xs h-9"
                    />
                    <p className="mt-1 text-[10px] text-zinc-400">
                      AES-256 encrypted on device. If empty, the system uses the default server key. Top-up account at <a href="https://fal.ai/dashboard/billing" target="_blank" rel="noreferrer" className="text-orange-400 underline">fal.ai/dashboard/billing</a>.
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-1 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        saveToken('fal', falToken)
                        toast.success('Fal.ai key saved!')
                      }}
                      className="text-xs h-8 border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                    >
                      Save Key
                    </Button>
                    {provider !== 'fal' ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          saveToken('fal', falToken)
                          setProvider('fal')
                          setModel('opencanva-ai')
                          toast.success('Switched to OpenCanva AI Ultra (Fal.ai FLUX)!')
                        }}
                        className="text-xs h-8 bg-orange-600 hover:bg-orange-500 text-white"
                      >
                        Set as Active Engine
                      </Button>
                    ) : (
                      <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Current Active Engine
                      </span>
                    )}
                  </div>
                </div>
              )}

              {byokProvider === 'cloudflare' && (
                <div className="space-y-3.5 p-3.5 bg-gradient-to-br from-zinc-950 to-zinc-900 border border-orange-500/30 rounded-xl shadow-lg">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-orange-500/20 border border-orange-500/40 flex items-center justify-center text-orange-400">
                        <Sparkles className="w-3.5 h-3.5" />
                      </div>
                      <div>
                        <h3 className="text-xs font-bold text-zinc-100">Cloudflare Workers AI Credentials</h3>
                        <p className="text-[10px] text-zinc-400">
                          10,000 Free Neurons Daily &bull; Requires Account ID + API Token
                        </p>
                      </div>
                    </div>
                    {cfAccountId.trim() && cfApiToken.trim() ? (
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-emerald-950/80 border border-emerald-700/60 text-emerald-400 rounded-full flex items-center gap-1">
                        <Check className="w-3 h-3 text-emerald-400" />
                        Configured
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-950/60 border border-amber-800/60 text-amber-300 rounded-full">
                        Keys Needed
                      </span>
                    )}
                  </div>

                  {/* Cloudflare Account ID Input */}
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-300 text-xs font-semibold">Cloudflare Account ID</Label>
                      <a
                        href="https://dash.cloudflare.com"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-orange-400 hover:underline flex items-center gap-1"
                      >
                        <span>Open Dashboard</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <Input
                      type="text"
                      placeholder="e.g. 1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d"
                      value={cfAccountId}
                      onChange={(e) => handleCfChange(e.target.value, cfApiToken)}
                      className="mt-1.5 bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600 font-mono text-xs h-9"
                    />
                    <p className="mt-1 text-[10px] text-zinc-400">
                      Found in Cloudflare Dashboard &gt; <strong>Workers &amp; Pages</strong> &gt; <strong>Overview</strong> (right sidebar).
                    </p>
                  </div>

                  {/* Cloudflare API Token Input */}
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-300 text-xs font-semibold">Cloudflare API Token</Label>
                      <a
                        href="https://dash.cloudflare.com/profile/api-tokens"
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-orange-400 hover:underline flex items-center gap-1"
                      >
                        <span>Create API Token</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                    <Input
                      type="password"
                      placeholder="Paste your Cloudflare API Token"
                      value={cfApiToken}
                      onChange={(e) => handleCfChange(cfAccountId, e.target.value)}
                      className="mt-1.5 bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600 font-mono text-xs h-9"
                    />
                    <p className="mt-1 text-[10px] text-zinc-400">
                      Requires <strong>Workers AI (Read/Edit)</strong> permissions. Encrypted in browser storage.
                    </p>
                  </div>

                  {/* Action Buttons */}
                  <div className="flex items-center justify-between pt-1 gap-2">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={handleSaveCfCredentials}
                      className="text-xs h-8 border-zinc-700 text-zinc-200 hover:bg-zinc-800"
                    >
                      Save Credentials
                    </Button>
                    {provider !== 'cloudflare' ? (
                      <Button
                        type="button"
                        size="sm"
                        onClick={() => {
                          handleSaveCfCredentials()
                          setProvider('cloudflare')
                          setModel('@cf/black-forest-labs/flux-1-schnell')
                          toast.success('Switched to Cloudflare Workers AI FLUX.1 Schnell!')
                        }}
                        className="text-xs h-8 bg-orange-600 hover:bg-orange-500 text-white"
                      >
                        Set as Active Engine
                      </Button>
                    ) : (
                      <span className="text-[11px] text-emerald-400 font-semibold flex items-center gap-1">
                        <Check className="w-3.5 h-3.5" />
                        Current Active Engine
                      </span>
                    )}
                  </div>
                </div>
              )}

              {/* Hugging Face Token Form */}
              {byokProvider === 'huggingface' && (
                <div className="space-y-3 p-3.5 bg-zinc-950/70 border border-zinc-800 rounded-xl">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-300 text-xs font-semibold">Hugging Face User Access Token</Label>
                    <a
                      href="https://huggingface.co/settings/tokens"
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-orange-400 hover:underline flex items-center gap-1"
                    >
                      <span>Get HF Token</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <Input
                    type="password"
                    placeholder="hf_xxxxxxxxxxxxxxxxxxxxxxx (Optional for Free Spaces)"
                    value={provider === 'huggingface' ? currentToken : (allTokens.huggingface || '')}
                    onChange={(e) => {
                      saveToken('huggingface', e.target.value)
                      setAllTokens((prev) => ({ ...prev, huggingface: e.target.value }))
                    }}
                    className="mt-1 bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600 font-mono text-xs h-9"
                  />
                  <p className="text-[10px] text-zinc-400">
                    Free Space models (Z-Image Turbo, FLUX.1 Schnell) work with 0 tokens. Add token for higher rate limits.
                  </p>
                  {provider !== 'huggingface' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setProvider('huggingface')
                        setModel('z-image-turbo')
                        toast.success('Switched to Hugging Face Z-Image Turbo!')
                      }}
                      className="text-xs h-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                    >
                      Set as Active Engine
                    </Button>
                  )}
                </div>
              )}

              {/* ChatGPT OAuth Proxy Info */}
              {byokProvider === 'openai-oauth' && (
                <div className="p-3.5 bg-zinc-950/80 border border-emerald-900/60 rounded-xl text-xs space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5 font-medium text-emerald-400">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>ChatGPT Account Proxy (Local)</span>
                    </div>
                    <button
                      type="button"
                      onClick={testProxyConnection}
                      disabled={isTestingProxy}
                      className="px-2 py-0.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 rounded text-[11px] flex items-center gap-1 transition-colors"
                    >
                      {isTestingProxy ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <RefreshCw className="w-3 h-3" />
                      )}
                      <span>Test Connection</span>
                    </button>
                  </div>
                  <p className="text-zinc-400 text-[11px] leading-relaxed">
                    Uses your personal ChatGPT account (Free, Plus, Team) for image generation via{' '}
                    <a
                      href="https://github.com/EvanZhouDev/openai-oauth"
                      target="_blank"
                      rel="noreferrer"
                      className="text-emerald-400 hover:underline"
                    >
                      openai-oauth
                    </a>
                    . Start the proxy in your terminal:
                  </p>
                  <div className="bg-zinc-900 px-2.5 py-1.5 rounded font-mono text-[11px] text-zinc-300 select-all border border-zinc-800 flex items-center justify-between">
                    <span>pnpm openai-oauth</span>
                    <span className="text-[10px] text-zinc-500 font-sans">Port 10531</span>
                  </div>
                  {proxyStatus && (
                    <div
                      className={`p-2 rounded text-[11px] border ${
                        proxyStatus.success
                          ? 'bg-emerald-950/40 border-emerald-800/60 text-emerald-300'
                          : 'bg-amber-950/40 border-amber-800/60 text-amber-300'
                      }`}
                    >
                      {proxyStatus.message}
                    </div>
                  )}
                  {provider !== 'openai-oauth' && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setProvider('openai-oauth')
                        setModel('gpt-image-2')
                        toast.success('Switched to OpenAI OAuth (ChatGPT)!')
                      }}
                      className="text-xs h-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-200 mt-2"
                    >
                      Set as Active Engine
                    </Button>
                  )}
                </div>
              )}

              {/* Gitee / ModelScope / Other Provider Input */}
              {(byokProvider === 'gitee' || byokProvider === 'modelscope') && (
                <div className="space-y-3 p-3.5 bg-zinc-950/70 border border-zinc-800 rounded-xl">
                  <div className="flex items-center justify-between">
                    <Label className="text-zinc-300 text-xs font-semibold">
                      {PROVIDER_CONFIGS[byokProvider]?.name} API Token
                    </Label>
                    <a
                      href={byokProvider === 'gitee' ? 'https://ai.gitee.com' : 'https://modelscope.cn'}
                      target="_blank"
                      rel="noreferrer"
                      className="text-[11px] text-orange-400 hover:underline flex items-center gap-1"
                    >
                      <span>Get Token</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  </div>
                  <Input
                    type="password"
                    placeholder={`Enter ${PROVIDER_CONFIGS[byokProvider]?.name} API Token`}
                    value={provider === byokProvider ? currentToken : (allTokens[byokProvider] || '')}
                    onChange={(e) => {
                      saveToken(byokProvider, e.target.value)
                      setAllTokens((prev) => ({ ...prev, [byokProvider]: e.target.value }))
                    }}
                    className="mt-1 bg-zinc-900 border-zinc-700 text-zinc-100 placeholder:text-zinc-600 font-mono text-xs h-9"
                  />
                  {provider !== byokProvider && (
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => {
                        setProvider(byokProvider)
                        toast.success(`Switched to ${PROVIDER_CONFIGS[byokProvider]?.name}!`)
                      }}
                      className="text-xs h-8 bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                    >
                      Set as Active Engine
                    </Button>
                  )}
                </div>
              )}

              {/* Active Generation Engine Section */}
              <div className="p-3.5 bg-zinc-950/50 border border-zinc-800 rounded-xl space-y-3">
                <div className="flex items-center justify-between">
                  <Label className="text-zinc-300 text-xs font-semibold">Active Generation Engine</Label>
                  <span className="text-[10px] text-zinc-500">Current Model Pipeline</span>
                </div>

                {/* Provider Selection */}
                <div>
                  <Label className="text-zinc-400 text-[11px]">{t('apiConfig.provider')}</Label>
                  <Select
                    value={provider}
                    onValueChange={(v) => {
                      setProvider(v as ProviderType)
                      setByokProvider(v as ProviderType)
                    }}
                  >
                    <SelectTrigger className="mt-1 bg-zinc-900 border-zinc-700 text-zinc-100 h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900/95 backdrop-blur-md border-zinc-700 text-white">
                      {PROVIDER_OPTIONS.map((opt) => (
                        <SelectItem key={opt.value} value={opt.value}>
                          {opt.label}
                          {!opt.requiresAuth && (
                            <span className="ml-2 text-xs text-green-500">{t('apiConfig.free')}</span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {/* Model Selection */}
                <div>
                  <Label className="text-zinc-400 text-[11px]">{t('apiConfig.model')}</Label>
                  <Select value={model} onValueChange={setModel}>
                    <SelectTrigger className="mt-1 bg-zinc-900 border-zinc-700 text-zinc-100 h-9">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900/95 backdrop-blur-md border-zinc-700 text-white">
                      {availableModels.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>

              {/* Token Stats */}
              {stats.total > 0 && (
                <div className="flex items-center gap-3 text-xs">
                  <span className="text-zinc-500">{t('apiConfig.tokenStats')}:</span>
                  <span className="text-zinc-400">
                    {t('apiConfig.totalTokens', { count: stats.total })}
                  </span>
                  <span className="text-green-500">
                    {t('apiConfig.activeTokens', { count: stats.active })}
                  </span>
                  {stats.exhausted > 0 && (
                    <span className="text-red-400">
                      {t('apiConfig.exhaustedTokens', { count: stats.exhausted })}
                    </span>
                  )}
                </div>
              )}

              {/* OpenCanva Watermark Setting */}
              <div className="flex items-center justify-between p-3 bg-zinc-950/80 border border-zinc-800 rounded-lg">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-zinc-200">
                    <Sparkles className="w-3.5 h-3.5 text-orange-400" />
                    <span>OpenCanva Brand Watermark</span>
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Stamp sleek OpenCanva AI watermark badge on image exports & canvas
                  </p>
                </div>
                <Switch
                  checked={watermark}
                  onCheckedChange={handleToggleWatermark}
                />
              </div>
            </div>
          )}

          {activeTab === 'optimize' && (
            <div className="space-y-4">
              {/* Optimize Provider Selection */}
              <div>
                <Label className="text-zinc-400 text-xs">Provider</Label>
                <Select
                  value={llmSettings.llmProvider}
                  onValueChange={(v) => setLLMProvider(v as LLMProviderType)}
                >
                  <SelectTrigger className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900/70 backdrop-blur-md border-zinc-700 text-white">
                    {LLM_PROVIDER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                        {!opt.needsAuth && (
                          <span className="ml-2 text-xs text-green-500">(Free)</span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom Provider Config */}
              {llmSettings.llmProvider === 'custom' ? (
                <>
                  <div>
                    <Label className="text-zinc-400 text-xs">API Base URL</Label>
                    <Input
                      type="text"
                      placeholder="https://api.openai.com/v1"
                      value={llmSettings.customOptimizeConfig.baseUrl}
                      onChange={(e) => {
                        setCustomOptimizeConfig({ baseUrl: e.target.value })
                        setOptimizeCustomModels([]) // Clear models when URL changes
                      }}
                      className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-zinc-400 text-xs">API Key</Label>
                    <Input
                      type="password"
                      placeholder="sk-..."
                      value={llmSettings.customOptimizeConfig.apiKey}
                      onChange={(e) => {
                        setCustomOptimizeConfig({ apiKey: e.target.value })
                        setOptimizeCustomModels([]) // Clear models when key changes
                      }}
                      className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-400 text-xs">Model</Label>
                      {llmSettings.customOptimizeConfig.baseUrl &&
                        llmSettings.customOptimizeConfig.apiKey && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={fetchOptimizeModels}
                            disabled={isLoadingOptimizeModels}
                            className="h-5 px-1.5 text-zinc-500 hover:text-zinc-300"
                          >
                            {isLoadingOptimizeModels ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                          </Button>
                        )}
                    </div>
                    {optimizeCustomModels.length > 0 ? (
                      <Select
                        value={llmSettings.customOptimizeConfig.model}
                        onValueChange={(v) => setCustomOptimizeConfig({ model: v })}
                      >
                        <SelectTrigger className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100">
                          <SelectValue placeholder="Select a model" />
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-900/70 backdrop-blur-md border-zinc-700 text-white max-h-60">
                          {optimizeCustomModels.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        type="text"
                        placeholder={isLoadingOptimizeModels ? 'Loading models...' : 'gpt-4o-mini'}
                        value={llmSettings.customOptimizeConfig.model}
                        onChange={(e) => setCustomOptimizeConfig({ model: e.target.value })}
                        className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs"
                      />
                    )}
                    {optimizeModelsError && (
                      <p className="text-red-400 text-[10px] mt-1">{optimizeModelsError}</p>
                    )}
                  </div>
                </>
              ) : (
                /* Standard Model Selection */
                <div>
                  <Label className="text-zinc-400 text-xs">Model</Label>
                  <Select value={llmSettings.llmModel} onValueChange={setLLMModel}>
                    <SelectTrigger className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900/70 backdrop-blur-md border-zinc-700 text-white">
                      {llmModels.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                          {m.description && (
                            <span className="ml-2 text-xs text-zinc-500">- {m.description}</span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* openai-oauth LLM Proxy note */}
              {llmSettings.llmProvider === 'openai-oauth' && (
                <div className="p-2.5 bg-zinc-950/70 border border-emerald-900/50 rounded-lg text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 text-emerald-400 font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Using ChatGPT Account for Prompt Optimization</span>
                  </div>
                  <p className="text-zinc-400 text-[11px]">
                    Routes prompt optimization through your local <span className="font-mono text-zinc-300">openai-oauth</span> proxy (port 10531) with free ChatGPT access.
                  </p>
                </div>
              )}

              {/* cloudflare-llm note */}
              {llmSettings.llmProvider === 'cloudflare-llm' && (
                <div className="p-2.5 bg-zinc-950/70 border border-amber-900/50 rounded-lg text-xs space-y-1.5">
                  <div className="flex items-center gap-1.5 text-amber-400 font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Using Cloudflare Workers AI for Prompt Optimization</span>
                  </div>
                  <p className="text-zinc-400 text-[11px]">
                    Powered by Meta Llama 3.1 8B Instruct running on Cloudflare's global edge network. Reuses your Cloudflare Account ID and API Token.
                  </p>
                </div>
              )}

              {/* Custom System Prompt */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <Label className="text-zinc-400 text-xs">
                    Custom System Prompt
                    {hasCustomPrompt && <span className="ml-2 text-purple-400">(Custom)</span>}
                  </Label>
                  {hasCustomPrompt && (
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => setCustomSystemPrompt('')}
                      className="h-6 px-2 text-zinc-500 hover:text-zinc-300"
                    >
                      <RotateCcw className="w-3 h-3 mr-1" />
                      Reset
                    </Button>
                  )}
                </div>
                <Textarea
                  rows={4}
                  value={llmSettings.customSystemPrompt}
                  onChange={(e) => setCustomSystemPrompt(e.target.value)}
                  placeholder={`${DEFAULT_OPTIMIZE_SYSTEM_PROMPT.slice(0, 200)}...`}
                  className="bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 resize-none text-xs"
                />
                <p className="text-zinc-600 text-[10px] mt-1">
                  Leave empty to use the default system prompt.
                </p>
              </div>
            </div>
          )}

          {activeTab === 'translate' && (
            <div className="space-y-4">
              {/* Auto-Translate Toggle */}
              <div className="flex items-center justify-between">
                <div>
                  <Label className="text-zinc-300 text-sm">Auto-Translate</Label>
                  <p className="text-zinc-500 text-xs mt-0.5">
                    Automatically translate Chinese prompts to English
                  </p>
                </div>
                <Switch
                  checked={llmSettings.autoTranslate}
                  onCheckedChange={setAutoTranslate}
                  className="data-[state=unchecked]:[&>span]:bg-zinc-500 data-[state=checked]:[&>span]:bg-blue-500"
                />
              </div>

              {/* Translate Provider Selection */}
              <div>
                <Label className="text-zinc-400 text-xs">Provider</Label>
                <Select
                  value={llmSettings.translateProvider}
                  onValueChange={(v) => setTranslateProvider(v as LLMProviderType)}
                >
                  <SelectTrigger className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent className="bg-zinc-900/70 backdrop-blur-md border-zinc-700 text-white">
                    {LLM_PROVIDER_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                        {!opt.needsAuth && (
                          <span className="ml-2 text-xs text-green-500">(Free)</span>
                        )}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Custom Provider Config */}
              {llmSettings.translateProvider === 'custom' ? (
                <>
                  <div>
                    <Label className="text-zinc-400 text-xs">API Base URL</Label>
                    <Input
                      type="text"
                      placeholder="https://api.openai.com/v1"
                      value={llmSettings.customTranslateConfig.baseUrl}
                      onChange={(e) => {
                        setCustomTranslateConfig({ baseUrl: e.target.value })
                        setTranslateCustomModels([]) // Clear models when URL changes
                      }}
                      className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs"
                    />
                  </div>
                  <div>
                    <Label className="text-zinc-400 text-xs">API Key</Label>
                    <Input
                      type="password"
                      placeholder="sk-..."
                      value={llmSettings.customTranslateConfig.apiKey}
                      onChange={(e) => {
                        setCustomTranslateConfig({ apiKey: e.target.value })
                        setTranslateCustomModels([]) // Clear models when key changes
                      }}
                      className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs"
                    />
                  </div>
                  <div>
                    <div className="flex items-center justify-between">
                      <Label className="text-zinc-400 text-xs">Model</Label>
                      {llmSettings.customTranslateConfig.baseUrl &&
                        llmSettings.customTranslateConfig.apiKey && (
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={fetchTranslateModels}
                            disabled={isLoadingTranslateModels}
                            className="h-5 px-1.5 text-zinc-500 hover:text-zinc-300"
                          >
                            {isLoadingTranslateModels ? (
                              <Loader2 className="w-3 h-3 animate-spin" />
                            ) : (
                              <RefreshCw className="w-3 h-3" />
                            )}
                          </Button>
                        )}
                    </div>
                    {translateCustomModels.length > 0 ? (
                      <Select
                        value={llmSettings.customTranslateConfig.model}
                        onValueChange={(v) => setCustomTranslateConfig({ model: v })}
                      >
                        <SelectTrigger className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100">
                          <SelectValue placeholder="Select a model" />
                        </SelectTrigger>
                        <SelectContent className="bg-zinc-900/70 backdrop-blur-md border-zinc-700 text-white max-h-60">
                          {translateCustomModels.map((m) => (
                            <SelectItem key={m.id} value={m.id}>
                              {m.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <Input
                        type="text"
                        placeholder={isLoadingTranslateModels ? 'Loading models...' : 'gpt-4o-mini'}
                        value={llmSettings.customTranslateConfig.model}
                        onChange={(e) => setCustomTranslateConfig({ model: e.target.value })}
                        className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100 placeholder:text-zinc-600 text-xs"
                      />
                    )}
                    {translateModelsError && (
                      <p className="text-red-400 text-[10px] mt-1">{translateModelsError}</p>
                    )}
                  </div>
                </>
              ) : (
                /* Standard Model Selection */
                <div>
                  <Label className="text-zinc-400 text-xs">Model</Label>
                  <Select value={llmSettings.translateModel} onValueChange={setTranslateModel}>
                    <SelectTrigger className="mt-1 bg-zinc-950 border-zinc-800 text-zinc-100">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="bg-zinc-900/70 backdrop-blur-md border-zinc-700 text-white">
                      {translateModels.map((m) => (
                        <SelectItem key={m.id} value={m.id}>
                          {m.name}
                          {m.description && (
                            <span className="ml-2 text-xs text-zinc-500">- {m.description}</span>
                          )}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
