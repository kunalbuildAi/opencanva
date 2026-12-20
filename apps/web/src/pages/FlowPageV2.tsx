import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  type Node,
  ReactFlow,
  ReactFlowProvider,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import { DEFAULT_TRANSLATE_SYSTEM_PROMPT } from '@z-image/shared'
import { Aperture, Download, History, Key, LayoutTemplate, Loader2, Maximize2, Settings, Trash2, Video, Wand2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { ImageHistory } from '@/components/feature/ImageHistory'
import { OpenAIModal } from '@/components/feature/OpenAIModal'
import { SettingsModal } from '@/components/feature/SettingsModal'
import { ConfigNode } from '@/components/flow/ConfigNode'
import { FlowInput } from '@/components/flow/FlowInput'
import { ImageNode } from '@/components/flow/ImageNode'
import { Lightbox } from '@/components/flow/Lightbox'
import { type ContextMenuState, NodeContextMenu } from '@/components/flow/NodeContextMenu'
import { PromptEnhancerNode } from '@/components/flow/PromptEnhancerNode'
import { UpscalerNode } from '@/components/flow/UpscalerNode'
import { VideoNode } from '@/components/flow/VideoNode'
import { WorkflowTemplatesModal } from '@/components/flow/WorkflowTemplatesModal'
import {
  buildChatTokenWithPrefix,
  createOpenAIClientForBaseUrl,
  getFullChatModelId,
  openai,
} from '@/lib/api'
import {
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
import { decryptTokenFromStore, encryptAndStoreToken, loadAllTokens } from '@/lib/crypto'
import { downloadImagesAsZip } from '@/lib/utils'
import {
  type CreditState,
  getCredits,
  isByokActive,
  subscribeCredits,
} from '@/lib/creditStore'
import { LAYOUT, useFlowStore } from '@/stores/flowStore'

const nodeTypes = {
  configNode: ConfigNode,
  imageNode: ImageNode,
  videoNode: VideoNode,
  promptEnhancer: PromptEnhancerNode,
  upscalerNode: UpscalerNode,
}

function FlowCanvas() {
  const { t } = useTranslation()

  // Flow store - subscribe to actual state values
  const configNodes = useFlowStore((s) => s.configNodes)
  const imageNodes = useFlowStore((s) => s.imageNodes)
  const customNodes = useFlowStore((s) => s.customNodes)
  const previewConfig = useFlowStore((s) => s.previewConfig)
  const updateConfigPosition = useFlowStore((s) => s.updateConfigPosition)
  const updateCustomNodePosition = useFlowStore((s) => s.updateCustomNodePosition)
  const addCustomNode = useFlowStore((s) => s.addCustomNode)
  const loadTemplateNodes = useFlowStore((s) => s.loadTemplateNodes)
  const loadConfigForEditing = useFlowStore((s) => s.loadConfigForEditing)
  const clearAll = useFlowStore((s) => s.clearAll)
  const deleteConfig = useFlowStore((s) => s.deleteConfig)
  const deleteImage = useFlowStore((s) => s.deleteImage)

  // Download state
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadProgress, setDownloadProgress] = useState('')
  const [showHistory, setShowHistory] = useState(false)
  const [showOpenAIModal, setShowOpenAIModal] = useState(false)
  const [showTemplatesModal, setShowTemplatesModal] = useState(false)

  // Context menu state
  const [contextMenu, setContextMenu] = useState<ContextMenuState | null>(null)

  // Compute nodes from state
  const nodes = useMemo(() => {
    const result: Node[] = [...configNodes, ...imageNodes, ...customNodes]

    // Add preview node if exists
    if (previewConfig) {
      const confirmedCount = configNodes.length
      const position = {
        x: LAYOUT.FIRST_CONFIG_X + confirmedCount * LAYOUT.CONFIG_SPACING,
        y: LAYOUT.FIRST_CONFIG_Y,
      }
      result.push({
        id: previewConfig.id,
        type: 'configNode',
        position,
        data: previewConfig,
        draggable: false,
      })
    }

    return result
  }, [configNodes, imageNodes, customNodes, previewConfig])

  // Compute edges from state
  const edges = useMemo(() => {
    const list = imageNodes.map((imageNode) => ({
      id: `edge-${imageNode.data.configId}-${imageNode.id}`,
      source: imageNode.data.configId,
      target: imageNode.id,
      type: 'smoothstep',
      style: { stroke: '#3f3f46', strokeWidth: 1.5 },
    }))

    // Template connections
    if (customNodes.some((n) => n.id.startsWith('tpl-'))) {
      if (customNodes.some((n) => n.id === 'tpl-prompt-1') && configNodes.some((n) => n.id === 'tpl-config-1')) {
        list.push({ id: 'edge-tpl-1-2', source: 'tpl-prompt-1', target: 'tpl-config-1', type: 'smoothstep', style: { stroke: '#f59e0b', strokeWidth: 2 } })
      }
      if (configNodes.some((n) => n.id === 'tpl-config-1') && customNodes.some((n) => n.id === 'tpl-upscale-1')) {
        list.push({ id: 'edge-tpl-2-3', source: 'tpl-config-1', target: 'tpl-upscale-1', type: 'smoothstep', style: { stroke: '#06b6d4', strokeWidth: 2 } })
      }
      if (customNodes.some((n) => n.id === 'tpl-prompt-2') && configNodes.some((n) => n.id === 'tpl-config-2')) {
        list.push({ id: 'edge-tpl-prompt-2', source: 'tpl-prompt-2', target: 'tpl-config-2', type: 'smoothstep', style: { stroke: '#f59e0b', strokeWidth: 2 } })
      }
      if (configNodes.some((n) => n.id === 'tpl-config-2') && customNodes.some((n) => n.id === 'tpl-video-2')) {
        list.push({ id: 'edge-tpl-video-2', source: 'tpl-config-2', target: 'tpl-video-2', type: 'smoothstep', style: { stroke: '#8b5cf6', strokeWidth: 2 } })
      }
      if (customNodes.some((n) => n.id === 'tpl-prompt-3') && configNodes.some((n) => n.id === 'tpl-config-3')) {
        list.push({ id: 'edge-tpl-prompt-3', source: 'tpl-prompt-3', target: 'tpl-config-3', type: 'smoothstep', style: { stroke: '#f59e0b', strokeWidth: 2 } })
      }
      if (configNodes.some((n) => n.id === 'tpl-config-3') && customNodes.some((n) => n.id === 'tpl-video-3')) {
        list.push({ id: 'edge-tpl-video-3', source: 'tpl-config-3', target: 'tpl-video-3', type: 'smoothstep', style: { stroke: '#8b5cf6', strokeWidth: 2 } })
      }
    }

    return list
  }, [imageNodes, customNodes, configNodes])

  // Settings state
  const [tokens, setTokens] = useState<Record<ProviderType, string>>({
    a4f: '',
    gitee: '',
    huggingface: '',
    modelscope: '',
    cloudflare: '',
    'openai-oauth': '',
    fal: '',
  })
  const [provider, setProvider] = useState<ProviderType>(
    () => {
      const saved = loadSettings().provider
      return (saved && saved !== 'pollinations') ? saved : 'huggingface'
    }
  )
  const [model, setModel] = useState(() => {
    const saved = loadSettings().model
    return (saved && !saved.includes('pollinations') && saved !== 'flux' && saved !== 'turbo') ? saved : 'z-image-turbo'
  })
  const [showSettings, setShowSettings] = useState(false)
  const [isOptimizing, setIsOptimizing] = useState(false)
  const [isTranslating, setIsTranslating] = useState(false)

  // LLM Settings state
  const [llmSettings, setLLMSettings] = useState<LLMSettings>(loadLLMSettings)

  // 100 Daily Free Credits & BYOK Tracking
  const [credits, setCredits] = useState<CreditState>(getCredits)
  useEffect(() => {
    return subscribeCredits(setCredits)
  }, [])
  const isCurrentByok = isByokActive(provider, tokens[provider])

  // Load tokens
  useEffect(() => {
    loadAllTokens().then(setTokens)
  }, [])

  // Update model when provider changes
  useEffect(() => {
    const models = getModelsByProvider(provider)
    if (!models.find((m) => m.id === model)) {
      setModel(getDefaultModel(provider))
    }
  }, [provider, model])

  const saveToken = async (p: ProviderType, token: string) => {
    setTokens((prev) => ({ ...prev, [p]: token }))
    await encryptAndStoreToken(p, token)
  }

  const updateSettings = (patch: Partial<Record<string, unknown>>) => {
    const prev = loadSettings()
    saveSettings({ ...prev, ...patch })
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

  // Optimize prompt handler
  const handleOptimize = useCallback(
    async (prompt: string): Promise<string | null> => {
      if (!prompt.trim() || isOptimizing) return null

      setIsOptimizing(true)
      try {
        const provider = llmSettings.llmProvider
        const systemPrompt = `${getEffectiveSystemPrompt(llmSettings.customSystemPrompt)}\n\nEnsure the output is in English.`

        if (provider === 'custom') {
          const { baseUrl, apiKey, model } = llmSettings.customOptimizeConfig
          if (!baseUrl || !apiKey || !model) {
            toast.error('Please configure custom provider URL, API key, and model')
            return null
          }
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
          const out = resp.choices?.[0]?.message?.content?.trim()
          if (!out) throw new Error('Empty response from provider')
          toast.success(t('prompt.optimizeSuccess'))
          return out
        }

        // Get token for LLM provider
        let token: string | undefined
        switch (provider) {
          case 'gitee-llm':
            token = await decryptTokenFromStore('gitee')
            break
          case 'modelscope-llm':
            token = await decryptTokenFromStore('modelscope')
            break
          case 'huggingface-llm':
            token = await decryptTokenFromStore('huggingface')
            break
          case 'deepseek':
            token = await decryptTokenFromStore('deepseek')
            break
          case 'cloudflare-llm':
            token = await decryptTokenFromStore('cloudflare')
            break
        }

        const resp = await openai.chatCompletions(
          {
            model: getFullChatModelId(provider, llmSettings.llmModel),
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: prompt },
            ],
            max_tokens: 1000,
          },
          token ? buildChatTokenWithPrefix(provider, token) : undefined
        )

        const out = resp.choices?.[0]?.message?.content?.trim()
        if (!out) throw new Error('Empty response from provider')
        toast.success(t('prompt.optimizeSuccess'))
        return out
      } catch (err) {
        // Fallback to Cloudflare if available
        try {
          const cfTok = await decryptTokenFromStore('cloudflare')
          if (cfTok && llmSettings.llmProvider !== 'cloudflare-llm') {
            const resp = await openai.chatCompletions(
              {
                model: 'cf/@cf/meta/llama-3.1-8b-instruct',
                messages: [
                  { role: 'system', content: `${getEffectiveSystemPrompt(llmSettings.customSystemPrompt)}\n\nEnsure the output is in English.` },
                  { role: 'user', content: prompt },
                ],
                max_tokens: 1000,
              },
              `cf:${cfTok}`
            )
            const fallbackOut = resp.choices?.[0]?.message?.content?.trim()
            if (fallbackOut) {
              toast.success(t('prompt.optimizeSuccess'))
              return fallbackOut
            }
          }
        } catch {
          // ignore fallback error
        }

        const msg = err instanceof Error ? err.message : 'Optimization failed'
        toast.error(msg)
        return null
      } finally {
        setIsOptimizing(false)
      }
    },
    [isOptimizing, t, llmSettings]
  )

  // Translate prompt handler
  const handleTranslate = useCallback(
    async (prompt: string): Promise<string | null> => {
      if (!prompt.trim() || isTranslating) return null

      setIsTranslating(true)
      try {
        const provider = llmSettings.translateProvider

        if (provider === 'custom') {
          const { baseUrl, apiKey, model } = llmSettings.customTranslateConfig
          if (!baseUrl || !apiKey || !model) {
            toast.error('Please configure custom provider URL, API key, and model')
            return null
          }
          const client = createOpenAIClientForBaseUrl(baseUrl)
          const resp = await client.chatCompletions(
            {
              model,
              messages: [
                { role: 'system', content: DEFAULT_TRANSLATE_SYSTEM_PROMPT },
                { role: 'user', content: prompt },
              ],
              max_tokens: 1000,
              temperature: 0.3,
            },
            apiKey
          )
          const out = resp.choices?.[0]?.message?.content?.trim()
          if (!out) throw new Error('Empty response from provider')
          toast.success(t('prompt.translateSuccess'))
          return out
        }

        // Get token for translate provider
        let token: string | undefined
        switch (provider) {
          case 'gitee-llm':
            token = await decryptTokenFromStore('gitee')
            break
          case 'modelscope-llm':
            token = await decryptTokenFromStore('modelscope')
            break
          case 'huggingface-llm':
            token = await decryptTokenFromStore('huggingface')
            break
          case 'deepseek':
            token = await decryptTokenFromStore('deepseek')
            break
          case 'cloudflare-llm':
            token = await decryptTokenFromStore('cloudflare')
            break
        }

        const resp = await openai.chatCompletions(
          {
            model: getFullChatModelId(provider, llmSettings.translateModel),
            messages: [
              { role: 'system', content: DEFAULT_TRANSLATE_SYSTEM_PROMPT },
              { role: 'user', content: prompt },
            ],
            max_tokens: 1000,
            temperature: 0.3,
          },
          token ? buildChatTokenWithPrefix(provider, token) : undefined
        )

        const out = resp.choices?.[0]?.message?.content?.trim()
        if (!out) throw new Error('Empty response from provider')
        toast.success(t('prompt.translateSuccess'))
        return out
      } catch (err) {
        // Fallback to Cloudflare if available
        try {
          const cfTok = await decryptTokenFromStore('cloudflare')
          if (cfTok && llmSettings.translateProvider !== 'cloudflare-llm') {
            const resp = await openai.chatCompletions(
              {
                model: 'cf/@cf/meta/llama-3.1-8b-instruct',
                messages: [
                  { role: 'system', content: DEFAULT_TRANSLATE_SYSTEM_PROMPT },
                  { role: 'user', content: prompt },
                ],
                max_tokens: 1000,
                temperature: 0.3,
              },
              `cf:${cfTok}`
            )
            const fallbackOut = resp.choices?.[0]?.message?.content?.trim()
            if (fallbackOut) {
              toast.success(t('prompt.translateSuccess'))
              return fallbackOut
            }
          }
        } catch {
          // ignore fallback error
        }

        const msg = err instanceof Error ? err.message : 'Translation failed'
        toast.error(msg)
        return null
      } finally {
        setIsTranslating(false)
      }
    },
    [isTranslating, t, llmSettings]
  )

  // Quick-add custom nodes
  const handleAddVideoNode = useCallback(() => {
    const id = `video-${Date.now()}`
    const offset = customNodes.length * 30
    addCustomNode({
      id,
      type: 'videoNode',
      position: { x: 340 + offset, y: 180 + offset },
      data: {
        id,
        duration: 5,
        aspectRatio: '16:9',
      },
    })
    toast.success('Video Generator node added')
  }, [addCustomNode, customNodes.length])

  const handleAddPromptNode = useCallback(() => {
    const id = `prompt-${Date.now()}`
    const offset = customNodes.length * 30
    addCustomNode({
      id,
      type: 'promptEnhancer',
      position: { x: 260 + offset, y: 140 + offset },
      data: {
        id,
      },
    })
    toast.success('Prompt Architect node added')
  }, [addCustomNode, customNodes.length])

  const handleAddUpscalerNode = useCallback(() => {
    const id = `upscaler-${Date.now()}`
    const offset = customNodes.length * 30
    addCustomNode({
      id,
      type: 'upscalerNode',
      position: { x: 420 + offset, y: 220 + offset },
      data: {
        id,
        scale: 2,
      },
    })
    toast.success('Clarity Upscaler node added')
  }, [addCustomNode, customNodes.length])

  // Handle node drag - group dragging for config nodes (real-time)
  const onNodeDrag = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === 'configNode' && !node.data.isPreview) {
        updateConfigPosition(node.id, node.position.x, node.position.y)
      } else if (node.type === 'videoNode' || node.type === 'promptEnhancer' || node.type === 'upscalerNode') {
        updateCustomNodePosition(node.id, node.position.x, node.position.y)
      }
    },
    [updateConfigPosition, updateCustomNodePosition]
  )

  // Handle node drag stop - finalize position
  const onNodeDragStop = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === 'configNode' && !node.data.isPreview) {
        updateConfigPosition(node.id, node.position.x, node.position.y)
      } else if (node.type === 'videoNode' || node.type === 'promptEnhancer' || node.type === 'upscalerNode') {
        updateCustomNodePosition(node.id, node.position.x, node.position.y)
      }
    },
    [updateConfigPosition, updateCustomNodePosition]
  )

  // Handle node double click - load config for editing
  const onNodeDoubleClick = useCallback(
    (_: React.MouseEvent, node: Node) => {
      if (node.type === 'configNode' && !node.data.isPreview) {
        loadConfigForEditing(node.id)
      }
    },
    [loadConfigForEditing]
  )

  // Handle node right click - show context menu
  const onNodeContextMenu = useCallback((event: React.MouseEvent, node: Node) => {
    // Prevent default context menu
    event.preventDefault()

    // Don't show context menu for preview nodes
    if (node.data.isPreview) return

    // Only show for config and image nodes
    if (node.type !== 'configNode' && node.type !== 'imageNode') return

    setContextMenu({
      nodeId: node.id,
      nodeType: node.type as 'configNode' | 'imageNode',
      x: event.clientX,
      y: event.clientY,
    })
  }, [])

  // Close context menu
  const closeContextMenu = useCallback(() => {
    setContextMenu(null)
  }, [])

  // Handle clear all
  const handleClearAll = useCallback(() => {
    if (confirm(t('flow.clearConfirm'))) {
      clearAll()
    }
  }, [clearAll, t])

  // Handle download all images
  const handleDownloadAll = useCallback(async () => {
    // Get all images with URL data
    const imagesWithData = imageNodes.filter((n) => n.data.imageUrl)
    if (imagesWithData.length === 0) {
      toast.info(t('flow.noImages') || 'No images to download')
      return
    }

    setIsDownloading(true)
    setDownloadProgress(t('flow.downloadProgress', { current: 0, total: imagesWithData.length }))

    try {
      const images: Array<{ url: string; filename: string }> = []

      for (let i = 0; i < imagesWithData.length; i++) {
        const node = imagesWithData[i]
        const url = node.data.imageUrl || null

        if (url) {
          images.push({
            url,
            filename: `opencanva-${i + 1}-${node.data.seed}.png`,
          })
        }
      }

      await downloadImagesAsZip(images, `opencanva-images-${Date.now()}.zip`, (current, total) => {
        setDownloadProgress(t('flow.downloadProgress', { current, total }))
      })
    } catch (error) {
      console.error('Failed to download images:', error)
    } finally {
      setIsDownloading(false)
      setDownloadProgress('')
    }
  }, [imageNodes, t])

  return (
    <div className="h-screen w-screen bg-[#080a10] overflow-hidden relative select-none">
      {/* 1. Top Canva-Unified Studio Header */}
      <header
        className="h-14 px-4 sm:px-6 flex items-center justify-between text-white z-40 fixed top-0 left-0 right-0 shadow-sm"
        style={{ background: 'linear-gradient(90deg, #00C4CC 0%, #5A32FA 52%, #7D2AE8 100%)' }}
      >
        {/* Brand & Mode Navigation */}
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-sm transition-all">
              <Aperture className="w-4 h-4 text-white stroke-[2.2]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight font-display text-white">OPENCANVA</span>
            </div>
          </Link>

          {/* Home / Studio / Flow / Design Segmented Switcher */}
          <div className="hidden sm:flex items-center p-0.5 rounded-full bg-black/20 border border-white/15 ml-2">
            <Link
              to="/"
              className="px-2.5 py-0.5 rounded-full text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Canva Home Screen"
            >
              Home
            </Link>
            <Link
              to="/studio"
              className="px-2.5 py-0.5 rounded-full text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Switch to AI Studio"
            >
              AI Studio
            </Link>
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white text-[#7D2AE8] shadow-sm flex items-center gap-1.5">
              Flow Canvas
            </span>
            <Link
              to="/design"
              className="px-2.5 py-0.5 rounded-full text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Switch to Canva Design Studio"
            >
              Design Studio
            </Link>
          </div>

          {/* Quick Nodes & Templates Toolbar */}
          <div className="hidden md:flex items-center gap-1.5 ml-3 pl-3 border-l border-white/[0.08]">
            <button
              type="button"
              onClick={() => setShowTemplatesModal(true)}
              className="text-xs px-2.5 py-1 rounded-full bg-gradient-to-r from-amber-500/15 to-orange-500/15 hover:from-amber-500/25 hover:to-orange-500/25 border border-amber-500/30 text-amber-300 font-medium flex items-center gap-1.5 shadow-[0_0_12px_rgba(245,158,11,0.15)] transition-all cursor-pointer"
              title="Load Ready-to-Use Workflow Templates"
            >
              <LayoutTemplate className="w-3.5 h-3.5" />
              <span>Templates</span>
            </button>

            <button
              type="button"
              onClick={handleAddVideoNode}
              className="text-xs px-2.5 py-1 rounded-full bg-violet-500/10 hover:bg-violet-500/20 border border-violet-500/25 text-violet-300 font-medium flex items-center gap-1 transition-all cursor-pointer"
              title="Add Video Generator Node"
            >
              <Video className="w-3.5 h-3.5" />
              <span>+ Video</span>
            </button>

            <button
              type="button"
              onClick={handleAddPromptNode}
              className="text-xs px-2.5 py-1 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 font-medium flex items-center gap-1 transition-all cursor-pointer"
              title="Add AI Prompt Enhancer Node"
            >
              <Wand2 className="w-3.5 h-3.5" />
              <span>+ Prompt</span>
            </button>

            <button
              type="button"
              onClick={handleAddUpscalerNode}
              className="text-xs px-2.5 py-1 rounded-full bg-cyan-500/10 hover:bg-cyan-500/20 border border-cyan-500/25 text-cyan-300 font-medium flex items-center gap-1 transition-all cursor-pointer"
              title="Add Neural Upscaler Node"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>+ Upscaler</span>
            </button>
          </div>
        </div>

        {/* Right Header Controls */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Download All Images ZIP (if any image generated) */}
          {imageNodes.some((n) => n.data.imageUrl) && (
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={isDownloading}
              className="text-xs px-3 py-1 rounded-full bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 text-emerald-300 font-medium flex items-center gap-1.5 transition-all cursor-pointer"
              title="Download all generated images as ZIP"
            >
              {isDownloading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>{downloadProgress || 'Exporting...'}</span>
                </>
              ) : (
                <>
                  <Download className="w-3.5 h-3.5" />
                  <span>Export All</span>
                </>
              )}
            </button>
          )}

          {/* Clear Canvas (if any nodes) */}
          {(configNodes.length > 0 || imageNodes.length > 0 || customNodes.length > 0) && (
            <button
              type="button"
              onClick={handleClearAll}
              className="text-xs px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-red-500/15 hover:text-red-300 border border-white/[0.08] hover:border-red-500/30 text-zinc-400 transition-all cursor-pointer flex items-center gap-1.5"
              title="Clear Flow Canvas"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          )}

          {/* Credits / BYOK Status Pill */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className={`text-xs px-3 py-1 rounded-full border transition-all cursor-pointer font-medium ${
              isCurrentByok
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                : 'bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]'
            }`}
          >
            {isCurrentByok ? '✨ Unlimited (BYOK)' : `⚡ ${credits.remaining} Credits`}
          </button>

          {/* History */}
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="p-2 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="Recent Generations"
          >
            <History className="w-4 h-4" />
          </button>

          {/* Dev API */}
          <button
            type="button"
            onClick={() => setShowOpenAIModal(true)}
            className="p-2 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors cursor-pointer"
            title="OpenAI-compatible Dev API"
          >
            <Key className="w-4 h-4" />
          </button>

          {/* Settings / Model Pill */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="text-xs px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.08] text-zinc-300 hover:text-white flex items-center gap-1.5 transition-all cursor-pointer"
            title="Configure Models & Keys"
          >
            <Settings className="w-3.5 h-3.5 text-zinc-400" />
            <span className="font-medium truncate max-w-[110px]">{PROVIDER_CONFIGS[provider]?.name || provider}</span>
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
          </button>
        </div>
      </header>

      {/* 2. Infinite Flow Canvas */}
      <div className="w-full h-full pt-14">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodeDrag={onNodeDrag}
          onNodeDragStop={onNodeDragStop}
          onNodeDoubleClick={onNodeDoubleClick}
          onNodeContextMenu={onNodeContextMenu}
          onPaneClick={closeContextMenu}
          onPaneContextMenu={closeContextMenu}
          fitView={false}
          minZoom={0.2}
          maxZoom={2}
          defaultEdgeOptions={{
            type: 'smoothstep',
            style: { stroke: 'rgba(59, 130, 246, 0.4)', strokeWidth: 1.5 },
          }}
          proOptions={{ hideAttribution: true }}
          className="pixza-flow-wrapper"
        >
          <Background variant={BackgroundVariant.Dots} color="rgba(255, 255, 255, 0.08)" gap={24} size={1.2} />
          <Controls className="pixza-flow-controls !bottom-28 !left-6" />
          <MiniMap
            nodeColor={(node) => {
              if (node.type === 'configNode') {
                return node.data.isPreview ? '#3b82f6' : '#2563eb'
              }
              return '#141724'
            }}
            maskColor="rgba(8, 10, 16, 0.88)"
            className="pixza-flow-minimap !bottom-28 !right-6"
          />
        </ReactFlow>
      </div>

      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        provider={provider}
        model={model}
        currentToken={tokens[provider]}
        availableModels={getModelsByProvider(provider)}
        setProvider={(p) => {
          setProvider(p)
          updateSettings({ provider: p })
        }}
        setModel={(m) => {
          setModel(m)
          updateSettings({ model: m })
        }}
        saveToken={saveToken}
        llmSettings={llmSettings}
        setLLMProvider={setLLMProvider}
        setLLMModel={setLLMModel}
        setTranslateProvider={setTranslateProvider}
        setTranslateModel={setTranslateModel}
        setAutoTranslate={setAutoTranslate}
        setCustomSystemPrompt={setCustomSystemPrompt}
        setCustomOptimizeConfig={setCustomOptimizeConfig}
        setCustomTranslateConfig={setCustomTranslateConfig}
      />

      {/* OpenAI Developer API Modal */}
      <OpenAIModal
        open={showOpenAIModal}
        onClose={() => setShowOpenAIModal(false)}
      />

      {/* Flow Input */}
      <FlowInput
        providerLabel={`${provider} / ${model}`}
        onOptimize={handleOptimize}
        onTranslate={handleTranslate}
        isOptimizing={isOptimizing}
        isTranslating={isTranslating}
      />

      {/* Lightbox */}
      <Lightbox />

      <ImageHistory
        open={showHistory}
        onClose={() => setShowHistory(false)}
        onSelect={(item) => {
          // Flow doesn't have a single "current image" slot; open the item in a new tab.
          window.open(item.url, '_blank', 'noopener,noreferrer')
          toast.success(t('history.load'))
          setShowHistory(false)
        }}
      />

      {/* Node Context Menu */}
      {contextMenu && (
        <NodeContextMenu
          menu={contextMenu}
          onClose={closeContextMenu}
          onDeleteConfig={deleteConfig}
          onDeleteImage={deleteImage}
        />
      )}

      {/* Workflow Templates Modal */}
      <WorkflowTemplatesModal
        isOpen={showTemplatesModal}
        onClose={() => setShowTemplatesModal(false)}
        onSelectTemplate={(tpl) => loadTemplateNodes(tpl.nodes)}
      />
    </div>
  )
}

export default function FlowPageV2() {
  return (
    <ReactFlowProvider>
      <FlowCanvas />
    </ReactFlowProvider>
  )
}
