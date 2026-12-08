/**
 * Image Generator Hook
 *
 * Core state management and API calls for image generation
 */

import {
  DEFAULT_TRANSLATE_SYSTEM_PROMPT,
  getModelByProviderAndId,
  type ImageDetails,
  LLM_PROVIDER_CONFIGS,
  MODEL_CONFIGS,
} from '@z-image/shared'
import { useCallback, useEffect, useRef, useState } from 'react'
import { toast } from 'sonner'
import {
  buildChatTokenWithPrefix,
  buildImageTokenWithPrefix,
  createOpenAIClientForBaseUrl,
  getFullChatModelId,
  getFullImageModelId,
  openai,
} from '@/lib/api'
import {
  ASPECT_RATIOS,
  DEFAULT_NEGATIVE_PROMPT,
  DEFAULT_PROMPT,
  DEFAULT_SAMPLE_PROMPTS,
  getDefaultLLMModel,
  getDefaultModel,
  getEffectiveSystemPrompt,
  getModelsByProvider,
  type LLMProviderType,
  type LLMSettings,
  loadLLMSettings,
  loadSettings,
  PROVIDER_CONFIGS,
  type ProviderType,
  saveLLMSettings,
  saveSettings,
} from '@/lib/constants'
import { encryptAndStoreToken, loadAllTokens, loadTokensArray } from '@/lib/crypto'
import type { ImageHistoryItem } from '@/lib/historyStore'
import { pruneHistoryStorage, saveToHistory } from '@/lib/historyStore'
import { parseTokens, runWithTokenRotation } from '@/lib/tokenRotation'
import {
  type CreditState,
  consumeCredit,
  getCredits,
  isByokActive,
  subscribeCredits,
} from '@/lib/creditStore'

const IMAGE_DETAILS_KEY = 'lastImageDetails'

type ImageDetailsWithMeta = ImageDetails & { historyId?: string; generatedAt?: number }

export function useImageGenerator() {
  const [tokens, setTokens] = useState<Record<ProviderType, string>>({
    a4f: '',
    gitee: '',
    huggingface: '',
    modelscope: '',
    cloudflare: '',
    'openai-oauth': '',
    fal: '',
  })
  const [provider, setProvider] = useState<ProviderType>(() => {
    const saved = loadSettings().provider
    if (!saved || saved === 'pollinations') return 'huggingface'
    if (typeof localStorage !== 'undefined') {
      if (saved === 'gitee' && !localStorage.getItem('giteeToken')) return 'huggingface'
      if (saved === 'a4f' && !localStorage.getItem('a4fToken')) return 'huggingface'
      if (saved === 'modelscope' && !localStorage.getItem('msToken')) return 'huggingface'
    }
    return saved
  })
  const [model, setModel] = useState(() => {
    const savedModel = loadSettings().model
    const savedProvider = loadSettings().provider
    const noGiteeToken = typeof localStorage !== 'undefined' && !localStorage.getItem('giteeToken')
    if (
      !savedModel ||
      savedModel.includes('pollinations') ||
      savedModel === 'flux' ||
      savedModel === 'turbo' ||
      (savedProvider === 'gitee' && noGiteeToken)
    ) {
      return 'z-image-turbo'
    }
    return savedModel
  })
  const [prompt, setPrompt] = useState(() => loadSettings().prompt ?? DEFAULT_PROMPT)
  const [negativePrompt, setNegativePrompt] = useState(
    () => loadSettings().negativePrompt ?? DEFAULT_NEGATIVE_PROMPT
  )
  const [width, setWidth] = useState(() => loadSettings().width ?? 1024)
  const [height, setHeight] = useState(() => loadSettings().height ?? 1024)
  const [steps, setSteps] = useState(() => loadSettings().steps ?? 9)
  const [loading, setLoading] = useState(false)
  const [imageDetails, setImageDetails] = useState<ImageDetailsWithMeta | null>(() => {
    try {
      const stored =
        (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(IMAGE_DETAILS_KEY) : null) ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem(IMAGE_DETAILS_KEY) : null)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })
  const [historyId, setHistoryId] = useState<string | null>(() => {
    try {
      const stored =
        (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(IMAGE_DETAILS_KEY) : null) ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem(IMAGE_DETAILS_KEY) : null)
      if (!stored) return null
      const parsed = JSON.parse(stored) as ImageDetailsWithMeta
      return parsed?.historyId || null
    } catch {
      return null
    }
  })
  const [generatedAt, setGeneratedAt] = useState<number | null>(() => {
    try {
      const stored =
        (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(IMAGE_DETAILS_KEY) : null) ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem(IMAGE_DETAILS_KEY) : null)
      if (!stored) return null
      const parsed = JSON.parse(stored) as ImageDetailsWithMeta
      return typeof parsed?.generatedAt === 'number' ? parsed.generatedAt : null
    } catch {
      return null
    }
  })
  const [status, setStatus] = useState('Ready.')
  const [elapsed, setElapsed] = useState(0)
  const [selectedRatio, setSelectedRatio] = useState(() => loadSettings().selectedRatio ?? '1:1')
  const [uhd, setUhd] = useState(() => loadSettings().uhd ?? false)
  const [showInfo, setShowInfo] = useState(false)
  const [isBlurred, setIsBlurred] = useState(() => localStorage.getItem('isBlurred') === 'true')
  const [seed, setSeed] = useState<number>(() => Math.floor(Math.random() * 2147483647))
  const [isRandomSeed, setIsRandomSeed] = useState<boolean>(true)
  const [guidanceScale, setGuidanceScale] = useState<number>(7.5)
  const [mode, setMode] = useState<'txt2img' | 'img2img' | 'inpaint' | 'upscale'>('txt2img')
  const [sourceImage, setSourceImage] = useState<string | null>(null)
  const [maskImage, setMaskImage] = useState<string | null>(null)
  const [strength, setStrength] = useState<number>(0.75)
  const [upscaleFactor, setUpscaleFactor] = useState<number>(2)
  const [isAnalyzingImage, setIsAnalyzingImage] = useState(false)
  const [suggestedTags, setSuggestedTags] = useState<string[]>([])
  const [detectedStyle, setDetectedStyle] = useState<string | null>(null)
  const initialized = useRef(false)

  // LLM Settings for prompt optimization
  const [llmSettings, setLLMSettings] = useState<LLMSettings>(loadLLMSettings)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [isTranslating, setIsTranslating] = useState(false)

  // 100 Daily Free Credits & BYOK Tracking
  const [credits, setCredits] = useState<CreditState>(getCredits)
  useEffect(() => {
    return subscribeCredits(setCredits)
  }, [])

  // Get current token for selected provider
  const currentToken = tokens[provider]
  const isCurrentByok = isByokActive(provider, currentToken)

  // Get models for current provider
  const availableModels = getModelsByProvider(provider)

  const selectedModelConfig = getModelByProviderAndId(provider, model)

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true
      loadAllTokens().then(setTokens)
    }
  }, [])

  // Update model when provider changes
  useEffect(() => {
    const models = getModelsByProvider(provider)
    if (!models.find((m) => m.id === model)) {
      setModel(getDefaultModel(provider))
    }
  }, [provider, model])

  // Update steps when model changes (use model default if available).
  const lastModelKeyRef = useRef<string>('')
  useEffect(() => {
    const key = `${provider}:${model}`
    if (key === lastModelKeyRef.current) return
    lastModelKeyRef.current = key

    const stepCfg = selectedModelConfig?.features?.steps
    if (stepCfg) setSteps(stepCfg.default)
  }, [provider, model, selectedModelConfig])

  useEffect(() => {
    if (initialized.current) {
      saveSettings({
        prompt,
        negativePrompt,
        width,
        height,
        steps,
        selectedRatio,
        uhd,
        provider,
        model,
      })
    }
  }, [prompt, negativePrompt, width, height, steps, selectedRatio, uhd, provider, model])

  useEffect(() => {
    if (imageDetails) {
      // 1. Try sessionStorage first (supports larger base64 images without polluting localStorage)
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.setItem(IMAGE_DETAILS_KEY, JSON.stringify(imageDetails))
        }
      } catch {
        // ignore sessionStorage errors
      }

      // 2. Try localStorage, safely catching QuotaExceededError
      try {
        localStorage.setItem(IMAGE_DETAILS_KEY, JSON.stringify(imageDetails))
      } catch {
        // If quota exceeded, prune older history and store lightweight metadata
        try {
          pruneHistoryStorage()
          const lightweight: ImageDetailsWithMeta = {
            ...imageDetails,
            url: imageDetails.url?.startsWith('data:') ? '' : imageDetails.url,
          }
          localStorage.setItem(IMAGE_DETAILS_KEY, JSON.stringify(lightweight))
        } catch {
          // If still fails, silently ignore to never crash React
        }
      }
    } else {
      try {
        localStorage.removeItem(IMAGE_DETAILS_KEY)
      } catch {}
      try {
        if (typeof sessionStorage !== 'undefined') {
          sessionStorage.removeItem(IMAGE_DETAILS_KEY)
        }
      } catch {}
    }
  }, [imageDetails])

  useEffect(() => {
    try {
      localStorage.setItem('isBlurred', String(isBlurred))
    } catch {}
  }, [isBlurred])

  useEffect(() => {
    if (!loading) return
    setElapsed(0)
    const timer = setInterval(() => setElapsed((e) => e + 0.1), 100)
    return () => clearInterval(timer)
  }, [loading])

  const saveToken = async (p: ProviderType, token: string) => {
    setTokens((prev) => ({ ...prev, [p]: token }))
    await encryptAndStoreToken(p, token)
    if (token) toast.success(`${PROVIDER_CONFIGS[p].name} token saved`)
  }

  const addStatus = useCallback((msg: string) => {
    setStatus((prev) => `${prev}\n${msg}`)
  }, [])

  const handleRatioSelect = (ratio: (typeof ASPECT_RATIOS)[number]) => {
    setSelectedRatio(ratio.label)
    const preset = uhd ? ratio.presets[1] : ratio.presets[0]
    setWidth(preset.w)
    setHeight(preset.h)
  }

  const handleUhdToggle = (enabled: boolean) => {
    setUhd(enabled)
    const ratio = ASPECT_RATIOS.find((r) => r.label === selectedRatio)
    if (ratio) {
      const preset = enabled ? ratio.presets[1] : ratio.presets[0]
      setWidth(preset.w)
      setHeight(preset.h)
    }
  }

  const handleDownload = async () => {
    if (!imageDetails?.url) return
    const { downloadImage } = await import('@/lib/utils')
    await downloadImage(imageDetails.url, `zenith-${Date.now()}.png`, imageDetails.provider)
  }

  const handleDelete = () => {
    setImageDetails(null)
    setHistoryId(null)
    setGeneratedAt(null)
    setIsBlurred(false)
    setShowInfo(false)
    toast.success('Image deleted')
  }

  const handleLoadFromHistory = useCallback((item: ImageHistoryItem) => {
    setProvider(item.providerId)
    setModel(item.modelId)
    setPrompt(item.prompt)
    setNegativePrompt(item.negativePrompt || '')
    setWidth(item.width)
    setHeight(item.height)
    setSteps(item.steps)

    setHistoryId(item.id)
    setGeneratedAt(item.timestamp)
    setIsBlurred(false)
    setShowInfo(false)

    if (typeof item.seed === 'number') {
      setSeed(item.seed)
      setIsRandomSeed(false)
    }

    setImageDetails({
      url: item.url,
      provider: item.providerName,
      model: item.modelName,
      dimensions: `${item.width} x ${item.height}`,
      duration: item.duration || '',
      seed: item.seed,
      steps: item.steps,
      prompt: item.prompt,
      negativePrompt: item.negativePrompt || '',
      historyId: item.id,
      generatedAt: item.timestamp,
    })
    toast.success('Loaded from history')
  }, [])

  const handleRandomizeSeed = useCallback(() => {
    const newSeed = Math.floor(Math.random() * 2147483647)
    setSeed(newSeed)
    return newSeed
  }, [])

  const handleRandomizePrompt = useCallback(() => {
    const list = DEFAULT_SAMPLE_PROMPTS.filter((p) => p !== prompt)
    const next = list[Math.floor(Math.random() * list.length)] || DEFAULT_SAMPLE_PROMPTS[0]
    setPrompt(next)
    toast.info('Inspiration prompt loaded')
  }, [prompt])

  const handleRemixPrompt = useCallback(() => {
    if (!prompt.trim()) return
    const newSeed = Math.floor(Math.random() * 2147483647)
    setSeed(newSeed)
    setIsRandomSeed(false)
    toast.success('Seed randomized for remix variation!')
  }, [prompt])

  const handleGenerate = async () => {
    const providerConfig = PROVIDER_CONFIGS[provider]
    const providerTokens = parseTokens(currentToken)

    if (providerConfig.requiresAuth && providerTokens.length === 0) {
      toast.error(
        `Please configure your ${providerConfig.name} token in Tokens settings, or select a free model (Hugging Face / Cloudflare)`
      )
      return
    }

    if (!isCurrentByok && credits.remaining <= 0) {
      toast.error(
        'Daily limit reached (0/100 credits remaining). Add your personal Hugging Face or Cloudflare token in Tokens settings (BYOK) for unlimited generations!',
        { duration: 6000 }
      )
      return
    }

    setLoading(true)
    setImageDetails(null)
    setHistoryId(null)
    setGeneratedAt(null)
    setIsBlurred(false)
    setShowInfo(false)
    setStatus('Initializing...')

    try {
      addStatus(`Sending request to ${providerConfig.name}...`)
      const start = Date.now()
      const effectiveSeed = isRandomSeed ? Math.floor(Math.random() * 2147483647) : (seed || 42)
      if (isRandomSeed) {
        setSeed(effectiveSeed)
      }

      const supportsNegative = selectedModelConfig?.features?.negativePrompt ?? true
      const effectiveNegativePrompt = supportsNegative ? negativePrompt : ''
      const supportsGuidance = !!selectedModelConfig?.features?.guidanceScale

      const request = {
        model: getFullImageModelId(provider, model),
        prompt,
        ...(effectiveNegativePrompt ? { negative_prompt: effectiveNegativePrompt } : {}),
        ...(supportsGuidance ? { guidance_scale: guidanceScale } : {}),
        size: `${width}x${height}`,
        steps,
        seed: effectiveSeed,
        n: 1,
        response_format: 'url' as const,
        ...(sourceImage ? { image_url: sourceImage, image: sourceImage } : {}),
        ...(maskImage ? { mask_url: maskImage, mask: maskImage } : {}),
        ...(mode === 'img2img' ? { strength } : {}),
        ...(mode === 'upscale' ? { scale: upscaleFactor } : {}),
        pipeline: mode,
      }

      const rotated = await runWithTokenRotation(
        provider,
        providerTokens,
        (t) =>
          openai.generateImage(request, t ? buildImageTokenWithPrefix(provider, t) : undefined),
        { allowAnonymous: !providerConfig.requiresAuth }
      )

      if (!rotated.success) throw new Error(rotated.error)

      const url = rotated.data.data?.[0]?.url
      if (!url) throw new Error('No image returned')

      const durationMs = Date.now() - start
      const duration = `${(durationMs / 1000).toFixed(1)}s`

      const modelName = getModelsByProvider(provider).find((m) => m.id === model)?.name || model
      const details: ImageDetails = {
        url,
        provider: providerConfig.name,
        model: modelName,
        dimensions: `${width} x ${height}`,
        duration,
        seed: effectiveSeed,
        steps,
        prompt,
        negativePrompt: negativePrompt || '',
      }

      addStatus(`Image generated in ${duration}!`)

      const now = Date.now()
      const newHistoryId = saveToHistory({
        url: details.url,
        prompt: details.prompt,
        negativePrompt: details.negativePrompt,
        providerId: provider,
        providerName: details.provider,
        modelId: model,
        modelName: details.model,
        width,
        height,
        steps: details.steps,
        seed: details.seed,
        duration: details.duration,
        source: 'home',
      })

      setHistoryId(newHistoryId)
      setGeneratedAt(now)
      setImageDetails({ ...details, historyId: newHistoryId, generatedAt: now })

      // Deduct 1 credit for free anonymous generations, 0 for BYOK
      if (!isCurrentByok) {
        const consumption = consumeCredit(1)
        if (consumption.remaining <= 5 && consumption.remaining > 0) {
          toast.info(
            `${consumption.remaining} free credits remaining today. Add your personal key in Settings for unlimited generations!`
          )
        }
      }

      toast.success('Image generated!')
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'An error occurred'
      addStatus(`Error: ${msg}`)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  // LLM Settings handlers
  const updateLLMSettings = useCallback((updates: Partial<LLMSettings>) => {
    setLLMSettings((prev) => {
      const newSettings = { ...prev, ...updates }
      saveLLMSettings(newSettings)
      return newSettings
    })
  }, [])

  const setLLMProvider = useCallback(
    (provider: LLMProviderType) => {
      updateLLMSettings({
        llmProvider: provider,
        llmModel: getDefaultLLMModel(provider),
      })
    },
    [updateLLMSettings]
  )

  const setLLMModel = useCallback(
    (model: string) => {
      updateLLMSettings({ llmModel: model })
    },
    [updateLLMSettings]
  )

  const setAutoTranslate = useCallback(
    (enabled: boolean) => {
      updateLLMSettings({ autoTranslate: enabled })
    },
    [updateLLMSettings]
  )

  const setCustomSystemPrompt = useCallback(
    (prompt: string) => {
      updateLLMSettings({ customSystemPrompt: prompt })
    },
    [updateLLMSettings]
  )

  const setTranslateProvider = useCallback(
    (provider: LLMProviderType) => {
      updateLLMSettings({
        translateProvider: provider,
        translateModel: getDefaultLLMModel(provider),
      })
    },
    [updateLLMSettings]
  )

  const setTranslateModel = useCallback(
    (model: string) => {
      updateLLMSettings({ translateModel: model })
    },
    [updateLLMSettings]
  )

  const setCustomOptimizeConfig = useCallback(
    (config: Partial<{ baseUrl: string; apiKey: string; model: string }>) => {
      setLLMSettings((prev) => {
        const newSettings = {
          ...prev,
          customOptimizeConfig: { ...prev.customOptimizeConfig, ...config },
        }
        saveLLMSettings(newSettings)
        return newSettings
      })
    },
    []
  )

  const setCustomTranslateConfig = useCallback(
    (config: Partial<{ baseUrl: string; apiKey: string; model: string }>) => {
      setLLMSettings((prev) => {
        const newSettings = {
          ...prev,
          customTranslateConfig: { ...prev.customTranslateConfig, ...config },
        }
        saveLLMSettings(newSettings)
        return newSettings
      })
    },
    []
  )

  // Get tokens for LLM provider (maps llm provider to token provider)
  const getTokensForLLMProvider = useCallback(
    async (llmProvider: LLMProviderType): Promise<string[]> => {
      switch (llmProvider) {
        case 'gitee-llm':
          return loadTokensArray('gitee')
        case 'modelscope-llm':
          return loadTokensArray('modelscope')
        case 'huggingface-llm':
          return loadTokensArray('huggingface')
        case 'deepseek':
          return loadTokensArray('deepseek')
        case 'cloudflare-llm':
          return loadTokensArray('cloudflare')
        default:
          return []
      }
    },
    []
  )

  const getLLMTokens = useCallback(async (): Promise<string[]> => {
    return getTokensForLLMProvider(llmSettings.llmProvider)
  }, [llmSettings.llmProvider, getTokensForLLMProvider])

  const getTranslateTokens = useCallback(async (): Promise<string[]> => {
    return getTokensForLLMProvider(llmSettings.translateProvider)
  }, [llmSettings.translateProvider, getTokensForLLMProvider])

  // Optimize prompt handler
  const handleOptimize = useCallback(async () => {
    if (!prompt.trim() || isOptimizing) return

    setIsOptimizing(true)
    addStatus('Optimizing prompt...')

    try {
      const llmProvider = llmSettings.llmProvider
      const systemPrompt = `${getEffectiveSystemPrompt(llmSettings.customSystemPrompt)}\n\nEnsure the output is in English.`
      const modelId =
        llmProvider === 'custom' ? llmSettings.customOptimizeConfig.model : llmSettings.llmModel

      let optimized: string

      if (llmProvider === 'custom') {
        const { baseUrl, apiKey, model } = llmSettings.customOptimizeConfig
        if (!baseUrl || !apiKey || !model)
          throw new Error('Please configure custom provider URL, API key, and model')
        const client = createOpenAIClientForBaseUrl(baseUrl)
        const resp = await client.chatCompletions(
          {
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt },
            ],
            max_tokens: 1000,
          },
          apiKey
        )
        optimized = resp.choices?.[0]?.message?.content || ''
      } else {
        const cfg = LLM_PROVIDER_CONFIGS[llmProvider]
        const tokens = await getLLMTokens()
        const tokenProvider =
          llmProvider === 'gitee-llm'
            ? 'gitee'
            : llmProvider === 'modelscope-llm'
              ? 'modelscope'
              : llmProvider === 'huggingface-llm'
                ? 'huggingface'
                : llmProvider === 'deepseek'
                  ? 'deepseek'
                  : llmProvider === 'cloudflare-llm'
                    ? 'cloudflare'
                    : null

        if (cfg?.needsAuth && tokens.length === 0) {
          throw new Error(`Please configure your ${cfg.name} token first`)
        }

        if (!tokenProvider) {
          const resp = await openai.chatCompletions({
            model: getFullChatModelId(llmProvider, modelId),
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt },
            ],
            max_tokens: 1000,
          })
          optimized = resp.choices?.[0]?.message?.content || ''
        } else {
          const rotated = await runWithTokenRotation(
            tokenProvider,
            tokens,
            (t) =>
              openai.chatCompletions(
                {
                  model: getFullChatModelId(llmProvider, modelId),
                  messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: prompt },
                  ],
                  max_tokens: 1000,
                },
                t ? buildChatTokenWithPrefix(llmProvider, t) : undefined
              ),
            { allowAnonymous: !cfg?.needsAuth }
          )
          if (!rotated.success) throw new Error(rotated.error)
          optimized = rotated.data.choices?.[0]?.message?.content || ''
        }
      }

      if (!optimized.trim()) throw new Error('Empty response from provider')

      setPrompt(optimized)
      addStatus('Prompt optimized!')
      toast.success('Prompt optimized!')
    } catch (err) {
      // Automatic fallback to Cloudflare Llama 3.1 if available
      try {
        const cfTokens = await loadTokensArray('cloudflare')
        if (cfTokens.length > 0 && llmSettings.llmProvider !== 'cloudflare-llm') {
          addStatus('Falling back to Cloudflare Llama 3.1...')
          const rotated = await runWithTokenRotation(
            'cloudflare',
            cfTokens,
            (t) =>
              openai.chatCompletions(
                {
                  model: 'cf/@cf/meta/llama-3.1-8b-instruct',
                  messages: [
                    {
                      role: 'system',
                      content: `${getEffectiveSystemPrompt(llmSettings.customSystemPrompt)}\n\nEnsure the output is in English.`,
                    },
                    { role: 'user', content: prompt },
                  ],
                  max_tokens: 1000,
                },
                t ? `cf:${t}` : undefined
              )
          )
          if (rotated.success && rotated.data.choices?.[0]?.message?.content?.trim()) {
            const fallbackOpt = rotated.data.choices[0].message.content.trim()
            setPrompt(fallbackOpt)
            addStatus('Prompt optimized via Cloudflare Llama 3.1!')
            toast.success('Prompt optimized via Cloudflare Workers AI!')
            return
          }
        }
      } catch {
        // Fallback failed, continue to report original error
      }

      const msg = err instanceof Error ? err.message : 'Optimization failed'
      addStatus(`Error: ${msg}`)
      toast.error(msg)
    } finally {
      setIsOptimizing(false)
    }
  }, [prompt, isOptimizing, llmSettings, getLLMTokens, addStatus])

  // Translate prompt handler
  const handleTranslate = useCallback(async () => {
    if (!prompt.trim() || isTranslating) return

    setIsTranslating(true)
    addStatus('Translating prompt...')

    try {
      const llmProvider = llmSettings.translateProvider
      const systemPrompt = DEFAULT_TRANSLATE_SYSTEM_PROMPT
      const modelId =
        llmProvider === 'custom'
          ? llmSettings.customTranslateConfig.model
          : llmSettings.translateModel

      let translated: string

      if (llmProvider === 'custom') {
        const { baseUrl, apiKey, model } = llmSettings.customTranslateConfig
        if (!baseUrl || !apiKey || !model)
          throw new Error('Please configure custom provider URL, API key, and model')
        const client = createOpenAIClientForBaseUrl(baseUrl)
        const resp = await client.chatCompletions(
          {
            model,
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt },
            ],
            max_tokens: 1000,
            temperature: 0.3,
          },
          apiKey
        )
        translated = resp.choices?.[0]?.message?.content || ''
      } else {
        const cfg = LLM_PROVIDER_CONFIGS[llmProvider]
        const tokens = await getTranslateTokens()
        const tokenProvider =
          llmProvider === 'gitee-llm'
            ? 'gitee'
            : llmProvider === 'modelscope-llm'
              ? 'modelscope'
              : llmProvider === 'huggingface-llm'
                ? 'huggingface'
                : llmProvider === 'deepseek'
                  ? 'deepseek'
                  : llmProvider === 'cloudflare-llm'
                    ? 'cloudflare'
                    : null

        if (cfg?.needsAuth && tokens.length === 0) {
          throw new Error(`Please configure your ${cfg.name} token first`)
        }

        if (!tokenProvider) {
          const resp = await openai.chatCompletions({
            model: getFullChatModelId(llmProvider, modelId),
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt },
            ],
            max_tokens: 1000,
            temperature: 0.3,
          })
          translated = resp.choices?.[0]?.message?.content || ''
        } else {
          const rotated = await runWithTokenRotation(
            tokenProvider,
            tokens,
            (t) =>
              openai.chatCompletions(
                {
                  model: getFullChatModelId(llmProvider, modelId),
                  messages: [
                    { role: 'system', content: systemPrompt },
                    { role: 'user', content: prompt },
                  ],
                  max_tokens: 1000,
                  temperature: 0.3,
                },
                t ? buildChatTokenWithPrefix(llmProvider, t) : undefined
              ),
            { allowAnonymous: !cfg?.needsAuth }
          )
          if (!rotated.success) throw new Error(rotated.error)
          translated = rotated.data.choices?.[0]?.message?.content || ''
        }
      }

      if (!translated.trim()) throw new Error('Empty response from provider')

      setPrompt(translated)
      addStatus('Prompt translated!')
      toast.success('Prompt translated to English!')
    } catch (err) {
      // Automatic fallback to Cloudflare Llama 3.1 if available
      try {
        const cfTokens = await loadTokensArray('cloudflare')
        if (cfTokens.length > 0 && llmSettings.translateProvider !== 'cloudflare-llm') {
          addStatus('Falling back to Cloudflare Llama 3.1 for translation...')
          const rotated = await runWithTokenRotation(
            'cloudflare',
            cfTokens,
            (t) =>
              openai.chatCompletions(
                {
                  model: 'cf/@cf/meta/llama-3.1-8b-instruct',
                  messages: [
                    { role: 'system', content: DEFAULT_TRANSLATE_SYSTEM_PROMPT },
                    { role: 'user', content: prompt },
                  ],
                  max_tokens: 1000,
                  temperature: 0.3,
                },
                t ? `cf:${t}` : undefined
              )
          )
          if (rotated.success && rotated.data.choices?.[0]?.message?.content?.trim()) {
            const fallbackTrans = rotated.data.choices[0].message.content.trim()
            setPrompt(fallbackTrans)
            addStatus('Prompt translated via Cloudflare Llama 3.1!')
            toast.success('Prompt translated to English via Cloudflare Workers AI!')
            return
          }
        }
      } catch {
        // Fallback failed, continue to report original error
      }

      const msg = err instanceof Error ? err.message : 'Translation failed'
      addStatus(`Error: ${msg}`)
      toast.error(msg)
    } finally {
      setIsTranslating(false)
    }
  }, [prompt, isTranslating, llmSettings, getTranslateTokens, addStatus])

  // Vision / Image-to-Prompt Analysis
  const handleAnalyzeImage = useCallback(async () => {
    if (!sourceImage) {
      toast.error('Please upload or provide a source image to analyze')
      return
    }

    setIsAnalyzingImage(true)
    addStatus('Analyzing source image visual elements and style...')
    const toastId = toast.loading('Analyzing image visual features...')

    try {
      const activeToken = currentToken || tokens[provider]
      const tokenWithPrefix = activeToken ? buildImageTokenWithPrefix(provider, activeToken) : undefined

      const res = await openai.analyzeImage(
        {
          image: sourceImage,
          prompt: prompt.trim() || undefined,
        },
        tokenWithPrefix
      )

      if (res?.prompt) {
        setPrompt(res.prompt)
        if (res.tags && res.tags.length > 0) {
          setSuggestedTags(res.tags)
        }
        if (res.style) {
          setDetectedStyle(res.style)
        }
        addStatus(`Vision prompt generated: ${res.style || 'Aesthetic Analysis'}`)
        toast.success(`Prompt generated from image! (${res.style || 'Visual Analysis'})`, { id: toastId })
      } else {
        toast.info('Image analyzed, but no prompt suggested.', { id: toastId })
      }
    } catch (err) {
      console.error('Failed to analyze image:', err)
      const msg = err instanceof Error ? err.message : 'Failed to analyze image'
      addStatus(`Error: ${msg}`)
      toast.error(msg, { id: toastId })
    } finally {
      setIsAnalyzingImage(false)
    }
  }, [sourceImage, prompt, provider, currentToken, tokens, addStatus])

  return {
    // State
    tokens,
    currentToken,
    provider,
    model,
    availableModels,
    prompt,
    negativePrompt,
    width,
    height,
    steps,
    loading,
    imageDetails,
    setImageDetails,
    status,
    elapsed,
    selectedRatio,
    uhd,
    showInfo,
    isBlurred,
    allModels: MODEL_CONFIGS,
    // LLM State
    llmSettings,
    isOptimizing,
    isTranslating,
    // Setters
    setProvider,
    setModel,
    setPrompt,
    setNegativePrompt,
    setWidth,
    setHeight,
    setSteps,
    setShowInfo,
    setIsBlurred,
    // LLM Setters
    setLLMProvider,
    setLLMModel,
    setTranslateProvider,
    setTranslateModel,
    setAutoTranslate,
    setCustomSystemPrompt,
    setCustomOptimizeConfig,
    setCustomTranslateConfig,
    // Handlers
    saveToken,
    handleRatioSelect,
    handleUhdToggle,
    handleDownload,
    handleDelete,
    handleGenerate,
    handleLoadFromHistory,
    historyId,
    generatedAt,
    // Seed & Guidance
    seed,
    setSeed,
    isRandomSeed,
    setIsRandomSeed,
    guidanceScale,
    setGuidanceScale,
    handleRandomizeSeed,
    handleRandomizePrompt,
    handleRemixPrompt,
    // LLM Handlers
    handleOptimize,
    handleTranslate,
    // Vision / Image-to-Prompt Handlers & State
    isAnalyzingImage,
    suggestedTags,
    setSuggestedTags,
    detectedStyle,
    handleAnalyzeImage,
    // Daily Credits & BYOK
    credits,
    isCurrentByok,
    // Multi-pipeline State
    mode,
    setMode,
    sourceImage,
    setSourceImage,
    maskImage,
    setMaskImage,
    strength,
    setStrength,
    upscaleFactor,
    setUpscaleFactor,
  }
}
