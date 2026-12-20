import {
  Aperture,
  Check,
  ChevronDown,
  ClipboardCopy,
  Columns2,
  Copy,
  Dices,
  Download,
  Eraser,
  Eye,
  EyeOff,
  FlipHorizontal,
  History,
  Key,
  Layers,
  Loader2,
  Maximize2,
  Minus,
  Paintbrush,
  Palette,
  PanelLeft,
  PanelLeftClose,
  PanelRight,
  PanelRightClose,
  Plus,
  RotateCcw,
  Settings,
  SlidersHorizontal,
  Sparkles,
  Split,
  Trash2,
  Undo2,
  Upload,
  Wand2,
  X,
  Zap,
} from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { ImageHistory } from '@/components/feature/ImageHistory'
import { OpenAIModal } from '@/components/feature/OpenAIModal'
import { SettingsModal } from '@/components/feature/SettingsModal'
import { useImageGenerator } from '@/hooks/useImageGenerator'
import { ASPECT_RATIOS } from '@/lib/constants'
import { getHistory, type ImageHistoryItem } from '@/lib/historyStore'
import { smartContentAwareErase } from '@/lib/inpaint'
import { copyImageToClipboard } from '@/lib/utils'
import { isWatermarkEnabled, setWatermarkEnabled, subscribeWatermark } from '@/lib/watermark'

export default function ImageGenerator() {
  const navigate = useNavigate()
  const [showSettings, setShowSettings] = useState(false)
  const [showOpenAIModal, setShowOpenAIModal] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showNegativePrompt, setShowNegativePrompt] = useState(false)
  const [collapseLeft, setCollapseLeft] = useState(false)
  const [collapseRight, setCollapseRight] = useState(false)
  const [historyItems, setHistoryItems] = useState<ImageHistoryItem[]>([])
  const [watermark, setWatermark] = useState<boolean>(isWatermarkEnabled)
  const [copied, setCopied] = useState(false)

  // Split Comparison & Zoom/Pan Canvas State
  const [viewMode, setViewMode] = useState<'single' | 'split' | 'side-by-side'>('single')
  const [splitPos, setSplitPos] = useState(50)
  const [isDraggingSplit, setIsDraggingSplit] = useState(false)
  const [zoom, setZoom] = useState(1)
  const [pan, setPan] = useState({ x: 0, y: 0 })
  const [isPanning, setIsPanning] = useState(false)
  const [panStart, setPanStart] = useState({ x: 0, y: 0 })
  const splitStageRef = useRef<HTMLDivElement | null>(null)

  // Inpaint brush, eraser, mask undo stack and canvas state
  const [brushSize, setBrushSize] = useState(28)
  const [brushMode, setBrushMode] = useState<'brush' | 'eraser'>('brush')
  const [maskVisible, setMaskVisible] = useState(true)
  const [isDrawing, setIsDrawing] = useState(false)
  const [canUndoMask, setCanUndoMask] = useState(false)
  const inpaintCanvasRef = useRef<HTMLCanvasElement | null>(null)
  const maskUndoStackRef = useRef<ImageData[]>([])
  const lastPointRef = useRef<{ x: number; y: number } | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [copyingImage, setCopyingImage] = useState(false)
  const [isErasing, setIsErasing] = useState(false)

  useEffect(() => {
    return subscribeWatermark(setWatermark)
  }, [])

  const handleToggleWatermark = () => {
    const next = !watermark
    setWatermark(next)
    setWatermarkEnabled(next)
    toast.success(next ? 'Watermark enabled' : 'Watermark disabled')
  }

  const {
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
    elapsed,
    selectedRatio,
    isBlurred,
    isOptimizing,
    credits,
    isCurrentByok,
    llmSettings,
    setProvider,
    setModel,
    setPrompt,
    setNegativePrompt,
    setSteps,
    setLLMProvider,
    setLLMModel,
    setTranslateProvider,
    setTranslateModel,
    setAutoTranslate,
    setCustomSystemPrompt,
    setCustomOptimizeConfig,
    setCustomTranslateConfig,
    saveToken,
    handleRatioSelect,
    handleDownload,
    handleDelete,
    handleGenerate,
    handleLoadFromHistory,
    seed,
    setSeed,
    isRandomSeed,
    setIsRandomSeed,
    guidanceScale,
    setGuidanceScale,
    handleRandomizeSeed,
    handleRandomizePrompt,
    handleOptimize,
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
    // Vision Analysis State
    isAnalyzingImage,
    suggestedTags,
    handleAnalyzeImage,
  } = useImageGenerator()

  // Active preview image (either newly generated result or source image in editing/inpaint modes)
  const activeImgSrc = imageDetails?.url || null
  const displayCanvasImgSrc =
    mode === 'inpaint' && !activeImgSrc
      ? sourceImage
      : (activeImgSrc || (mode !== 'txt2img' ? sourceImage : null))

  // Auto-activate split mode when comparison is possible
  useEffect(() => {
    if (sourceImage && activeImgSrc && (mode === 'img2img' || mode === 'upscale' || mode === 'inpaint')) {
      setViewMode('split')
    } else {
      setViewMode('single')
    }
  }, [sourceImage, activeImgSrc, mode])

  // Drag handler for Split Slider
  const handleSplitDrag = useCallback((clientX: number) => {
    const container = splitStageRef.current
    if (!container) return
    const rect = container.getBoundingClientRect()
    const pos = ((clientX - rect.left) / rect.width) * 100
    setSplitPos(Math.max(5, Math.min(95, pos)))
  }, [])

  // Zoom and Pan Handlers
  const handleResetZoom = useCallback(() => {
    setZoom(1)
    setPan({ x: 0, y: 0 })
  }, [])

  const handleZoomIn = useCallback(() => {
    setZoom((prev) => Math.min(3, Number((prev + 0.25).toFixed(2))))
  }, [])

  const handleZoomOut = useCallback(() => {
    setZoom((prev) => Math.max(0.5, Number((prev - 0.25).toFixed(2))))
  }, [])

  const handleWheel = useCallback((e: React.WheelEvent) => {
    if (e.ctrlKey || e.metaKey) {
      e.preventDefault()
      const delta = e.deltaY < 0 ? 0.2 : -0.2
      setZoom((prev) => Math.max(0.5, Math.min(3, Number((prev + delta).toFixed(2)))))
    }
  }, [])

  // Continuous pointer movement for split slider & canvas pan
  useEffect(() => {
    if (!isDraggingSplit && !isPanning) return

    const handlePointerMove = (e: MouseEvent | TouchEvent) => {
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
      if (isDraggingSplit) {
        handleSplitDrag(clientX)
      } else if (isPanning) {
        setPan({ x: clientX - panStart.x, y: clientY - panStart.y })
      }
    }

    const handlePointerUp = () => {
      setIsDraggingSplit(false)
      setIsPanning(false)
    }

    window.addEventListener('mousemove', handlePointerMove)
    window.addEventListener('mouseup', handlePointerUp)
    window.addEventListener('touchmove', handlePointerMove)
    window.addEventListener('touchend', handlePointerUp)

    return () => {
      window.removeEventListener('mousemove', handlePointerMove)
      window.removeEventListener('mouseup', handlePointerUp)
      window.removeEventListener('touchmove', handlePointerMove)
      window.removeEventListener('touchend', handlePointerUp)
    }
  }, [isDraggingSplit, isPanning, handleSplitDrag, panStart])


  // Helper to commit canvas state to maskImage data URL
  const updateMaskFromCanvas = useCallback(() => {
    const canvas = inpaintCanvasRef.current
    if (!canvas) return
    const offscreen = document.createElement('canvas')
    offscreen.width = canvas.width
    offscreen.height = canvas.height
    const offCtx = offscreen.getContext('2d', { willReadFrequently: true })
    if (offCtx) {
      offCtx.fillStyle = '#000000'
      offCtx.fillRect(0, 0, offscreen.width, offscreen.height)
      offCtx.drawImage(canvas, 0, 0)
      const imgData = offCtx.getImageData(0, 0, offscreen.width, offscreen.height)
      const data = imgData.data
      let hasWhite = false
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] > 20) {
          data[i] = 255
          data[i + 1] = 255
          data[i + 2] = 255
          data[i + 3] = 255
          hasWhite = true
        } else {
          data[i] = 0
          data[i + 1] = 0
          data[i + 2] = 0
          data[i + 3] = 255
        }
      }
      offCtx.putImageData(imgData, 0, 0)
      setMaskImage(hasWhite ? offscreen.toDataURL('image/png') : null)
    }
  }, [setMaskImage])

  // Clear inpaint mask
  const handleClearMask = useCallback(() => {
    const canvas = inpaintCanvasRef.current
    if (canvas) {
      const ctx = canvas.getContext('2d', { willReadFrequently: true })
      if (ctx) {
        // Save to undo before clearing
        maskUndoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
        if (maskUndoStackRef.current.length > 20) maskUndoStackRef.current.shift()
        setCanUndoMask(true)
        ctx.clearRect(0, 0, canvas.width, canvas.height)
      }
    }
    setMaskImage(null)
    toast.info('Inpaint mask cleared')
  }, [setMaskImage])

  // Undo last mask stroke
  const handleUndoMask = useCallback(() => {
    const canvas = inpaintCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return
    const stack = maskUndoStackRef.current
    if (stack.length === 0) {
      toast.info('No mask strokes to undo')
      return
    }
    const previousState = stack.pop()
    if (previousState) {
      ctx.putImageData(previousState, 0, 0)
      updateMaskFromCanvas()
    }
    setCanUndoMask(stack.length > 0)
    toast.info('Undid mask stroke')
  }, [updateMaskFromCanvas])

  // Invert inpaint mask
  const handleInvertMask = useCallback(() => {
    const canvas = inpaintCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    // Save current state to undo
    maskUndoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
    if (maskUndoStackRef.current.length > 20) maskUndoStackRef.current.shift()
    setCanUndoMask(true)

    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height)
    const data = imgData.data
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 20) {
        data[i] = 0
        data[i + 1] = 0
        data[i + 2] = 0
        data[i + 3] = 0
      } else {
        data[i] = 245
        data[i + 1] = 158
        data[i + 2] = 11
        data[i + 3] = 180
      }
    }
    ctx.putImageData(imgData, 0, 0)
    updateMaskFromCanvas()
    toast.success('Inpaint mask inverted')
  }, [updateMaskFromCanvas])

  // Smart Content-Aware Object Eraser (client-side zero-latency removal)
  const handleSmartErase = useCallback(async () => {
    const targetSource = sourceImage || activeImgSrc
    if (!targetSource) {
      toast.error('No source image on canvas to erase from')
      return
    }
    if (!maskImage) {
      toast.info('Please brush over the object or text you want to remove first')
      return
    }

    try {
      setIsErasing(true)
      toast.loading('Erasing brushed object...', { id: 'smart-erase' })
      const erasedDataUrl = await smartContentAwareErase(targetSource, maskImage)

      setSourceImage(erasedDataUrl)
      if (setImageDetails) {
        setImageDetails({
          url: erasedDataUrl,
          seed: seed || 0,
          model: 'Smart Object Eraser (Content-Aware)',
          provider: 'local',
          dimensions: `${width}x${height}`,
          duration: '0.05s',
          steps: 1,
          prompt: 'Content-Aware Erase',
          negativePrompt: '',
        })
      }

      handleClearMask()
      toast.success('Brushed area erased cleanly!', { id: 'smart-erase' })
    } catch (err: any) {
      toast.error(`Erase failed: ${err.message || 'Unknown error'}`, { id: 'smart-erase' })
    } finally {
      setIsErasing(false)
    }
  }, [sourceImage, activeImgSrc, maskImage, handleClearMask, setImageDetails, seed, width, height, setSourceImage])

  // Coordinate helper
  const getCanvasCoords = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = inpaintCanvasRef.current
    if (!canvas) return null
    const rect = canvas.getBoundingClientRect()
    const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX
    const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY
    const scaleX = canvas.width / rect.width
    const scaleY = canvas.height / rect.height
    return {
      x: (clientX - rect.left) * scaleX,
      y: (clientY - rect.top) * scaleY,
    }
  }

  // Inpaint drawing handlers with smooth stroke interpolation
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = inpaintCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    // Save state to undo stack before starting stroke
    maskUndoStackRef.current.push(ctx.getImageData(0, 0, canvas.width, canvas.height))
    if (maskUndoStackRef.current.length > 20) maskUndoStackRef.current.shift()
    setCanUndoMask(true)

    setIsDrawing(true)
    const coords = getCanvasCoords(e)
    if (!coords) return
    lastPointRef.current = coords

    // Paint initial dot at click point
    ctx.save()
    if (brushMode === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.beginPath()
      ctx.arc(coords.x, coords.y, brushSize, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.fillStyle = 'rgba(245, 158, 11, 0.70)'
      ctx.beginPath()
      ctx.arc(coords.x, coords.y, brushSize, 0, Math.PI * 2)
      ctx.fill()
    }
    ctx.restore()
  }

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return
    const canvas = inpaintCanvasRef.current
    if (!canvas) return
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    if (!ctx) return

    const coords = getCanvasCoords(e)
    if (!coords) return
    const last = lastPointRef.current || coords

    ctx.save()
    if (brushMode === 'eraser') {
      ctx.globalCompositeOperation = 'destination-out'
      ctx.lineWidth = brushSize * 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(last.x, last.y)
      ctx.lineTo(coords.x, coords.y)
      ctx.stroke()
    } else {
      ctx.globalCompositeOperation = 'source-over'
      ctx.strokeStyle = 'rgba(245, 158, 11, 0.70)'
      ctx.fillStyle = 'rgba(245, 158, 11, 0.70)'
      ctx.lineWidth = brushSize * 2
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(last.x, last.y)
      ctx.lineTo(coords.x, coords.y)
      ctx.stroke()
    }
    ctx.restore()

    lastPointRef.current = coords
  }

  const stopDrawing = () => {
    if (!isDrawing) return
    setIsDrawing(false)
    lastPointRef.current = null
    updateMaskFromCanvas()
  }

  // Keyboard shortcuts for inpaint mode ([ / ] for brush size, B for brush, E for eraser, Ctrl+Z for undo)
  useEffect(() => {
    if (mode !== 'inpaint') return

    const handleInpaintKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement
      if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') return

      if (e.key === '[') {
        e.preventDefault()
        setBrushSize((s) => Math.max(8, s - 4))
      } else if (e.key === ']') {
        e.preventDefault()
        setBrushSize((s) => Math.min(100, s + 4))
      } else if (e.key === 'b' || e.key === 'B') {
        e.preventDefault()
        setBrushMode('brush')
        toast.info('Inpaint tool: Brush (Warm Amber)')
      } else if (e.key === 'e' || e.key === 'E') {
        e.preventDefault()
        setBrushMode('eraser')
        toast.info('Inpaint tool: Eraser')
      } else if ((e.ctrlKey || e.metaKey) && (e.key === 'z' || e.key === 'Z')) {
        e.preventDefault()
        handleUndoMask()
      }
    }

    window.addEventListener('keydown', handleInpaintKeyDown)
    return () => window.removeEventListener('keydown', handleInpaintKeyDown)
  }, [mode, handleUndoMask])

  // Direct PNG Copy to Clipboard handler
  const handleCopyImage = async () => {
    const targetImg = activeImgSrc || displayCanvasImgSrc
    if (!targetImg) return
    try {
      setCopyingImage(true)
      await copyImageToClipboard(targetImg, { watermark })
      toast.success('Image copied to clipboard (PNG)')
    } catch {
      toast.error('Could not copy image to clipboard')
    } finally {
      setCopyingImage(false)
    }
  }

  // File upload handler with automatic canvas proportional optimization
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    if (!file.type.startsWith('image/')) {
      toast.error('Please upload an image file (PNG, JPG, WebP)')
      return
    }
    const reader = new FileReader()
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string
      // Auto-downscale high-res images exceeding 1536px to prevent massive payloads and socket resets
      const img = new Image()
      img.onload = () => {
        const MAX_DIM = 1536
        if (img.width > MAX_DIM || img.height > MAX_DIM) {
          const canvas = document.createElement('canvas')
          const scale = Math.min(MAX_DIM / img.width, MAX_DIM / img.height)
          canvas.width = Math.round(img.width * scale)
          canvas.height = Math.round(img.height * scale)
          const ctx = canvas.getContext('2d')
          if (ctx) {
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
            const optimized = canvas.toDataURL('image/jpeg', 0.92)
            setSourceImage(optimized)
            if (mode === 'txt2img') setMode('img2img')
            toast.success('Source image loaded (optimized)')
            return
          }
        }
        setSourceImage(dataUrl)
        if (mode === 'txt2img') setMode('img2img')
        toast.success('Source image loaded')
      }
      img.onerror = () => {
        setSourceImage(dataUrl)
        if (mode === 'txt2img') setMode('img2img')
        toast.success('Source image loaded')
      }
      img.src = dataUrl
    }
    reader.readAsDataURL(file)
  }

  // Use current canvas image as source for img2img or inpaint
  const handleUseCurrentImageAsSource = (targetMode: 'img2img' | 'inpaint' | 'upscale') => {
    const targetImg = activeImgSrc || displayCanvasImgSrc
    if (!targetImg) {
      toast.error('No image available on canvas')
      return
    }
    setSourceImage(targetImg)
    setMode(targetMode)
    toast.success(`Switched to ${targetMode.toUpperCase()} mode`)
  }

  // Append suggested modifier tag to prompt
  const handleAppendTag = useCallback(
    (tag: string) => {
      const cleanTag = tag.replace(/^\+\s*/, '')
      if (!prompt.trim()) {
        setPrompt(cleanTag)
      } else if (!prompt.toLowerCase().includes(cleanTag.toLowerCase())) {
        setPrompt(`${prompt.trim()}, ${cleanTag}`)
      }
      toast.success(`Appended "${cleanTag}"`)
    },
    [prompt, setPrompt]
  )

  // Toggle style chip in prompt
  const handleToggleStyle = (token: string) => {
    if (prompt.includes(token)) {
      setPrompt(prompt.replace(new RegExp(`,?\\s*${token}`), '').trim())
    } else {
      const clean = prompt.trim()
      setPrompt(clean ? `${clean}, ${token}` : token)
      toast.success(`Added style: ${token}`)
    }
  }

  // Load history items
  const refreshHistory = useCallback(() => {
    try {
      const items = getHistory()
      setHistoryItems(items.slice(0, 18))
    } catch {
      setHistoryItems([])
    }
  }, [])

  useEffect(() => {
    refreshHistory()
  }, [imageDetails, refreshHistory])

  // Copy prompt helper
  const handleCopyPrompt = () => {
    if (!prompt) return
    navigator.clipboard.writeText(prompt)
    setCopied(true)
    toast.success('Prompt copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  // Aspect ratio change
  const onRatioChange = (ratioVal: string) => {
    const match = ASPECT_RATIOS.find(
      (r) => r.label === ratioVal || r.label === ratioVal.replace('/', ':')
    )
    if (match) {
      handleRatioSelect(match)
      toast.success(`Aspect ratio: ${match.label}`)
    }
  }

  // Handle enter key on prompt textarea
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      if (prompt.trim() && !loading) {
        handleGenerate()
      }
    }
  }

  // Starter Inspiration Prompts
  const inspirationPrompts = [
    {
      title: 'Neon Cyberpunk',
      text: 'Futuristic neo-Tokyo rain alley, reflections of violet and cyan neon signage on wet asphalt, volumetric mist, cinematic 35mm photography',
      tag: 'Cyberpunk',
    },
    {
      title: 'Cinematic Portrait',
      text: 'Close-up editorial portrait of an enigmatic astronomer, soft dusk rim lighting, subtle film grain, Kodak Portra 400 aesthetic, shallow depth of field',
      tag: 'Portrait',
    },
    {
      title: 'Minimalist Architecture',
      text: 'Brutalist concrete gallery cantilevered over a serene arctic lake, sunrise mist, high-contrast natural shadows, photorealistic architectural photography',
      tag: 'Architecture',
    },
  ]

  // Curated quick style presets
  const stylePresets = [
    { label: 'Cinematic 35mm', token: 'cinematic 35mm film still, soft golden lighting' },
    { label: 'Cyberpunk Neon', token: 'cyberpunk neon atmosphere, volumetric reflections' },
    { label: 'Anime Studio', token: 'Makoto Shinkai anime aesthetic, vibrant sky' },
    { label: 'Bioluminescent', token: 'bioluminescent glowing flora, mystical night' },
    { label: 'Brutalist Arch', token: 'minimalist brutalist architecture, dramatic shadow' },
    { label: 'Octane 8K', token: 'photorealistic 8k octane render, raytracing' },
    { label: 'Editorial Film', token: 'Kodak Portra 400 grain, high-fashion editorial' },
  ]

  // Selected model display name
  const currentModelObj = availableModels.find((m) => m.id === model)
  const modelDisplayName = currentModelObj?.name || 'FLUX.1 Turbo'

  return (
    <div className="mj-studio-viewport select-none">
      {/* Hidden file upload for Image-to-Image / Inpaint */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept="image/*"
        className="hidden"
      />

      {/* 1. TOP STUDIO NAVIGATION BAR (Canva Unified Gradient) */}
      <header
        className="mj-studio-header !border-b-0 shadow-sm"
        style={{ background: 'linear-gradient(90deg, #00C4CC 0%, #5A32FA 52%, #7D2AE8 100%)' }}
      >
        {/* Left: Brand Identity & Workspace Switcher */}
        <div className="flex items-center gap-3">
          <Link to="/" className="flex items-center gap-2.5 group">
            <div className="w-8 h-8 rounded-xl bg-white/15 border border-white/25 flex items-center justify-center backdrop-blur-sm transition-all">
              <Aperture className="w-4 h-4 text-white stroke-[2.2]" />
            </div>
            <div className="flex items-center gap-2">
              <span className="font-extrabold text-sm tracking-tight font-display text-white">
                OPENCANVA
              </span>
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
            <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-white text-[#7D2AE8] shadow-sm flex items-center gap-1.5">
              AI Studio
            </span>
            <Link
              to="/flow"
              className="px-2.5 py-0.5 rounded-full text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Switch to Batch Flow Canvas"
            >
              Flow Canvas
            </Link>
            <Link
              to="/design"
              className="px-2.5 py-0.5 rounded-full text-xs font-medium text-white/85 hover:text-white hover:bg-white/10 transition-all flex items-center gap-1"
              title="Switch to Canva Design Studio"
            >
              Design Studio
            </Link>
          </div>

          {/* Left Panel Toggle */}
          <button
            type="button"
            onClick={() => setCollapseLeft(!collapseLeft)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors ml-1"
            title={collapseLeft ? 'Show Creation Deck' : 'Hide Creation Deck'}
          >
            {collapseLeft ? <PanelLeft className="w-4 h-4" /> : <PanelLeftClose className="w-4 h-4" />}
          </button>
        </div>

        {/* Center: Mode Switcher Tabs */}
        <div className="hidden md:flex items-center gap-1 bg-black/40 border border-white/[0.08] p-1 rounded-xl">
          {(
            [
              { id: 'txt2img', label: 'Text to Image', icon: Sparkles },
              { id: 'img2img', label: 'Image to Image', icon: Layers },
              { id: 'inpaint', label: 'Inpaint Retouch', icon: Paintbrush },
              { id: 'upscale', label: '8K Ultra', icon: Zap },
            ] as const
          ).map((m) => {
            const Icon = m.icon
            const isActive = mode === m.id
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  setMode(m.id)
                  if ((m.id === 'img2img' || m.id === 'inpaint' || m.id === 'upscale') && activeImgSrc && !sourceImage) {
                    setSourceImage(activeImgSrc)
                  }
                }}
                className={`flex items-center gap-2 px-3 py-1 rounded-lg text-xs font-medium transition-all cursor-pointer ${
                  isActive
                    ? 'bg-amber-500/15 text-amber-200 border border-amber-500/35 shadow-[0_0_12px_rgba(245,158,11,0.15)] font-semibold'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-amber-400' : 'text-zinc-400'}`} />
                <span>{m.label}</span>
              </button>
            )
          })}
        </div>

        {/* Right Controls & Telemetry */}
        <div className="flex items-center gap-2 sm:gap-2.5">
          {/* Live Status Telemetry */}
          <div className="hidden lg:flex items-center gap-2 text-[11px] font-mono px-3 py-1 rounded-full border border-white/[0.07] bg-black/50 text-zinc-400">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                loading ? 'bg-amber-400 animate-ping' : 'bg-emerald-400'
              }`}
            />
            <span className={loading ? 'text-amber-300 font-semibold' : 'text-zinc-300'}>
              {loading ? `EXPOSING ${elapsed.toFixed(1)}s` : 'SYSTEM READY'}
            </span>
          </div>

          {/* Credits / BYOK Status Pill */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className={`text-xs px-3 py-1 rounded-full border transition-all cursor-pointer font-medium font-mono ${
              isCurrentByok
                ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/25 hover:bg-emerald-500/20 shadow-[0_0_12px_rgba(16,185,129,0.2)]'
                : 'bg-white/[0.04] text-zinc-300 border-white/[0.08] hover:bg-white/[0.08]'
            }`}
          >
            {isCurrentByok ? '✨ UNLIMITED BYOK' : `⚡ ${credits.remaining} CR`}
          </button>

          {/* History */}
          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className="p-2 rounded-full text-zinc-400 hover:text-amber-400 hover:bg-white/[0.06] transition-colors"
            title="Recent Generations"
          >
            <History className="w-4 h-4" />
          </button>

          {/* Dev API */}
          <button
            type="button"
            onClick={() => setShowOpenAIModal(true)}
            className="p-2 rounded-full text-zinc-400 hover:text-amber-400 hover:bg-white/[0.06] transition-colors"
            title="OpenAI-compatible Dev API"
          >
            <Key className="w-4 h-4" />
          </button>

          {/* Settings */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="p-2 rounded-full text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
            title="Settings & API Keys"
          >
            <Settings className="w-4 h-4" />
          </button>

          {/* Right Inspector Toggle */}
          <button
            type="button"
            onClick={() => setCollapseRight(!collapseRight)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-100 hover:bg-white/[0.06] transition-colors"
            title={collapseRight ? 'Show Parameters Inspector' : 'Hide Parameters Inspector'}
          >
            {collapseRight ? <PanelRight className="w-4 h-4" /> : <PanelRightClose className="w-4 h-4" />}
          </button>
        </div>
      </header>

      {/* 2. MAIN 3-COLUMN WORKSPACE */}
      <div className="mj-studio-layout">
        {/* ================================================================= */}
        {/* LEFT COLUMN: CREATION & PROMPT DECK                               */}
        {/* ================================================================= */}
        <aside className={`mj-col-left ${collapseLeft ? 'collapsed' : ''}`}>
          {/* Deck Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-wider font-mono text-zinc-300">
                Creation Deck
              </span>
            </div>
            <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.04] text-zinc-400 border border-white/[0.06] uppercase">
              {mode}
            </span>
          </div>

          {/* Source Image Dropzone (for Img2Img, Inpaint, 8K Upscale) */}
          {mode !== 'txt2img' && (
            <div className="mj-glass-card flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs font-medium text-zinc-300">
                <span className="flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5 text-amber-400" />
                  <span>Reference Canvas</span>
                </span>
                {sourceImage && (
                  <button
                    type="button"
                    onClick={() => {
                      setSourceImage(null)
                      setMaskImage(null)
                    }}
                    className="text-[11px] text-zinc-400 hover:text-red-400 transition-colors flex items-center gap-1"
                  >
                    <X className="w-3 h-3" />
                    <span>Clear</span>
                  </button>
                )}
              </div>

              {sourceImage ? (
                <div className="flex flex-col gap-2.5">
                  <div className="relative rounded-xl overflow-hidden aspect-video bg-black/60 border border-white/[0.1] group">
                    <img src={sourceImage} alt="Source" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 flex items-center justify-center gap-2 text-xs text-white transition-opacity font-medium cursor-pointer"
                    >
                      <Upload className="w-4 h-4" />
                      <span>Replace Image</span>
                    </button>
                  </div>

                  {/* Vision AI Auto-Analysis */}
                  <button
                    type="button"
                    onClick={handleAnalyzeImage}
                    disabled={isAnalyzingImage}
                    className="w-full py-1.5 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-xs font-medium flex items-center justify-center gap-2 transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isAnalyzingImage ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        <span>Analyzing Vision Latents...</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5" />
                        <span>Extract Tags via Vision AI</span>
                      </>
                    )}
                  </button>

                  {/* Mode-specific secondary controls */}
                  {mode === 'inpaint' && (
                    <div className="flex flex-col gap-2.5 pt-2 border-t border-white/[0.06]">
                      {/* Tool selector: Brush vs Eraser */}
                      <div className="flex items-center gap-1.5 p-1 bg-black/40 rounded-xl border border-white/[0.06]">
                        <button
                          type="button"
                          onClick={() => setBrushMode('brush')}
                          className={`flex-1 py-1 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 font-medium transition-all ${
                            brushMode === 'brush'
                              ? 'bg-amber-500 text-black shadow-sm font-semibold'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Paintbrush className="w-3.5 h-3.5" />
                          <span>Brush</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setBrushMode('eraser')}
                          className={`flex-1 py-1 px-2 rounded-lg text-xs flex items-center justify-center gap-1.5 font-medium transition-all ${
                            brushMode === 'eraser'
                              ? 'bg-amber-500 text-black shadow-sm font-semibold'
                              : 'text-zinc-400 hover:text-zinc-200'
                          }`}
                        >
                          <Eraser className="w-3.5 h-3.5" />
                          <span>Eraser</span>
                        </button>
                      </div>

                      {/* Brush Size Slider & Quick Presets */}
                      <div className="flex flex-col gap-1.5">
                        <div className="flex items-center justify-between text-[11px] text-zinc-400">
                          <span>Mask Brush Size</span>
                          <span className="font-mono text-amber-400 tabular-nums">{brushSize}px</span>
                        </div>
                        <input
                          type="range"
                          min="8"
                          max="90"
                          value={brushSize}
                          onChange={(e) => setBrushSize(Number.parseInt(e.target.value, 10))}
                          className="w-full accent-amber-400 cursor-pointer"
                        />
                        <div className="flex items-center gap-1 justify-between pt-0.5">
                          {[14, 28, 48, 72].map((sz) => (
                            <button
                              key={sz}
                              type="button"
                              onClick={() => setBrushSize(sz)}
                              className={`px-2 py-0.5 rounded text-[10px] font-mono transition-all ${
                                brushSize === sz
                                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                                  : 'bg-white/[0.03] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]'
                              }`}
                            >
                              {sz}px
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Inpaint Actions: Undo, Invert, Clear */}
                      <div className="grid grid-cols-3 gap-1 pt-1">
                        <button
                          type="button"
                          disabled={!canUndoMask}
                          onClick={handleUndoMask}
                          className={`py-1.5 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1 font-medium transition-all border ${
                            canUndoMask
                              ? 'bg-white/[0.04] border-white/[0.08] text-zinc-200 hover:border-amber-500/40 hover:text-amber-300'
                              : 'bg-transparent border-white/[0.04] text-zinc-600 cursor-not-allowed'
                          }`}
                          title="Undo stroke (Ctrl+Z)"
                        >
                          <Undo2 className="w-3 h-3" />
                          <span>Undo</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleInvertMask}
                          className="py-1.5 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1 font-medium transition-all bg-white/[0.04] border border-white/[0.08] text-zinc-200 hover:border-amber-500/40 hover:text-amber-300"
                          title="Invert mask"
                        >
                          <FlipHorizontal className="w-3 h-3" />
                          <span>Invert</span>
                        </button>
                        <button
                          type="button"
                          onClick={handleClearMask}
                          className="py-1.5 px-2 rounded-lg text-[11px] flex items-center justify-center gap-1 font-medium transition-all bg-white/[0.04] border border-white/[0.08] text-zinc-400 hover:text-red-400 hover:border-red-500/30"
                          title="Clear entire mask"
                        >
                          <Trash2 className="w-3 h-3" />
                          <span>Clear</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === 'img2img' && (
                    <div className="flex flex-col gap-1.5 pt-1 border-t border-white/[0.06]">
                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>Restyle Strength</span>
                        <span className="font-mono text-amber-400 tabular-nums">{strength.toFixed(2)}</span>
                      </div>
                      <input
                        type="range"
                        min="0.1"
                        max="1.0"
                        step="0.05"
                        value={strength}
                        onChange={(e) => setStrength(Number.parseFloat(e.target.value))}
                        className="w-full accent-amber-400 cursor-pointer"
                      />
                    </div>
                  )}

                  {mode === 'upscale' && (
                    <div className="flex items-center justify-between pt-1 border-t border-white/[0.06]">
                      <span className="text-[11px] text-zinc-400">Magnification Factor</span>
                      <div className="flex items-center gap-1.5">
                        {[2, 4].map((f) => (
                          <button
                            key={f}
                            type="button"
                            onClick={() => setUpscaleFactor(f)}
                            className={`px-2.5 py-0.5 rounded text-xs font-mono transition-all ${
                              upscaleFactor === f
                                ? 'bg-amber-500 text-black font-semibold shadow-sm'
                                : 'bg-white/[0.04] text-zinc-400 hover:text-zinc-200'
                            }`}
                          >
                            {f}x
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-xl border border-dashed border-white/[0.12] hover:border-amber-500/40 p-5 flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors bg-white/[0.01] hover:bg-amber-500/[0.03]"
                >
                  <Upload className="w-5 h-5 text-zinc-400" />
                  <span className="text-xs text-zinc-300 font-medium">Upload Reference Image</span>
                  <span className="text-[10px] text-zinc-500">PNG, JPG, or WebP up to 20MB</span>
                  {activeImgSrc && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation()
                        setSourceImage(activeImgSrc)
                      }}
                      className="mt-1 text-[11px] px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-zinc-200 transition-colors"
                    >
                      Use Canvas Image
                    </button>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Prompt Studio Box */}
          <div className="mj-prompt-container p-3 flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-[11px] text-zinc-400 pb-1 border-b border-white/[0.05]">
              <span className="font-mono text-zinc-500">PROMPT</span>
              <div className="flex items-center gap-1.5">
                {/* AI Prompt Enhancer */}
                <button
                  type="button"
                  onClick={handleOptimize}
                  disabled={isOptimizing || !prompt.trim()}
                  className="px-2.5 py-0.5 rounded-md bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/25 text-amber-300 text-[10.5px] font-medium flex items-center gap-1 transition-all cursor-pointer disabled:opacity-40"
                  title="Enhance prompt using LLM optimizer"
                >
                  {isOptimizing ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Wand2 className="w-3 h-3" />
                  )}
                  <span>Enhance</span>
                </button>

                {/* Randomize Prompt */}
                <button
                  type="button"
                  onClick={handleRandomizePrompt}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors"
                  title="Randomize Prompt Idea"
                >
                  <Dices className="w-3.5 h-3.5" />
                </button>

                {/* Copy Prompt */}
                <button
                  type="button"
                  onClick={handleCopyPrompt}
                  className="p-1 rounded-md text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06] transition-colors"
                  title="Copy Prompt"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                </button>

                {/* Clear Prompt button */}
                {prompt && (
                  <button
                    type="button"
                    onClick={() => {
                      setPrompt('')
                      toast.info('Prompt cleared')
                    }}
                    className="p-1 rounded-md text-zinc-400 hover:text-amber-400 hover:bg-white/[0.06] transition-colors"
                    title="Clear prompt"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <textarea
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                mode === 'inpaint'
                  ? 'Describe replacement object, or click "Erase Object" to seamlessly remove...'
                  : 'Describe what you want to imagine with cinematic details, lighting, mood...'
              }
              rows={4}
              className="w-full bg-transparent border-none outline-none text-zinc-100 placeholder:text-zinc-500 text-xs sm:text-[13px] leading-relaxed resize-none font-sans"
            />

            {/* Character & Token Telemetry */}
            <div className="flex items-center justify-between text-[10px] font-mono text-zinc-500 pt-1 border-t border-white/[0.04]">
              <span className="tabular-nums">{prompt.length} chars</span>
              <span>⌘ + Enter to Render</span>
            </div>
          </div>

          {/* Negative Prompt Drawer */}
          <div className="mj-glass-card p-3 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => setShowNegativePrompt(!showNegativePrompt)}
              className="flex items-center justify-between text-xs text-zinc-400 hover:text-zinc-200 transition-colors w-full"
            >
              <span className="flex items-center gap-1.5">
                <SlidersHorizontal className="w-3.5 h-3.5 text-zinc-500" />
                <span>Negative Prompt (Avoid)</span>
              </span>
              <ChevronDown
                className={`w-3.5 h-3.5 text-zinc-500 transition-transform ${
                  showNegativePrompt ? 'rotate-180' : ''
                }`}
              />
            </button>

            {showNegativePrompt && (
              <div className="flex flex-col gap-2 mt-1">
                <textarea
                  value={negativePrompt}
                  onChange={(e) => setNegativePrompt(e.target.value)}
                  placeholder="ugly, blurry, distorted, low quality, artifacts, watermark, bad anatomy..."
                  rows={2}
                  className="w-full bg-black/40 border border-white/[0.06] rounded-xl p-2.5 text-xs text-zinc-300 placeholder:text-zinc-600 outline-none focus:border-amber-500/40 resize-none font-sans"
                />
                <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                  <span className="text-[10px] text-zinc-500 font-mono">INJECT:</span>
                  {[
                    { label: '+ Quality Booster', token: 'ugly, deformed, noisy, blurry, distorted, low quality, bad anatomy, bad hands' },
                    { label: '+ Photo Clean', token: 'cartoon, 3D render, anime, illustration, CGI, drawing, plastic skin, unnatural' },
                    { label: '+ Anime Clean', token: 'photorealistic, photo, 3D render, low quality, compression artifacts, distorted eyes' },
                  ].map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        const clean = negativePrompt.trim()
                        if (!clean) {
                          setNegativePrompt(preset.token)
                        } else if (!clean.includes(preset.token.slice(0, 15))) {
                          setNegativePrompt(`${clean}, ${preset.token}`)
                        }
                        toast.success(`Applied ${preset.label}`)
                      }}
                      className="text-[10px] px-2 py-0.5 rounded bg-white/[0.03] border border-white/[0.06] text-zinc-400 hover:text-amber-300 hover:border-amber-500/30 transition-all cursor-pointer"
                    >
                      {preset.label}
                    </button>
                  ))}
                  {negativePrompt && (
                    <button
                      type="button"
                      onClick={() => {
                        setNegativePrompt('')
                        toast.info('Negative prompt cleared')
                      }}
                      className="text-[10px] px-2 py-0.5 rounded text-zinc-500 hover:text-red-400 transition-colors ml-auto cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Aesthetic Style Presets */}
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs text-zinc-400">
              <span className="flex items-center gap-1.5">
                <Palette className="w-3.5 h-3.5 text-amber-400" />
                <span>Aesthetic Modifiers</span>
              </span>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {stylePresets.map((st) => {
                const isActive = prompt.includes(st.token)
                return (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() => handleToggleStyle(st.token)}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all cursor-pointer ${
                      isActive
                        ? 'bg-amber-500/15 border-amber-500/40 text-amber-200 shadow-sm font-medium'
                        : 'bg-white/[0.03] border-white/[0.07] text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.06]'
                    }`}
                  >
                    {st.label}
                  </button>
                )
              })}
            </div>
          </div>

          {/* Vision Tags (if available) */}
          {suggestedTags.length > 0 && (
            <div className="flex flex-col gap-1.5">
              <span className="text-[11px] font-mono text-zinc-500">Detected Vision Tags:</span>
              <div className="flex flex-wrap gap-1">
                {suggestedTags.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleAppendTag(tag)}
                    className="text-[10.5px] font-mono px-2 py-0.5 rounded-full bg-amber-500/10 hover:bg-amber-500/20 border border-amber-500/20 text-amber-300 transition-all flex items-center gap-1"
                  >
                    <Plus className="w-2.5 h-2.5" />
                    <span>{tag}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Master Action Deck */}
          <div className="mt-auto pt-2 flex flex-col gap-2">
            {mode === 'inpaint' && (
              <button
                type="button"
                onClick={handleSmartErase}
                disabled={!maskImage || isErasing}
                className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-500 to-amber-400 hover:from-amber-400 hover:to-amber-300 text-black font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-[0_0_20px_rgba(245,158,11,0.25)] transition-all active:scale-[0.99] disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
              >
                {isErasing ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin text-black" />
                    <span>ERASING BRUSHED OBJECT...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4 text-black stroke-[2.2]" />
                    <span>ERASE BRUSHED OBJECT</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              onClick={handleGenerate}
              disabled={loading || !prompt.trim()}
              className={`${
                mode === 'inpaint'
                  ? 'w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-300 border border-white/[0.08] text-xs font-medium flex items-center justify-center gap-2 transition-all disabled:opacity-30 cursor-pointer'
                  : 'mj-generate-button w-full'
              }`}
            >
              {loading ? (
                <>
                  <Loader2 className={`w-4 h-4 animate-spin ${mode === 'inpaint' ? 'text-amber-400' : 'text-black'}`} />
                  <span className={`font-mono font-bold tabular-nums ${mode === 'inpaint' ? 'text-zinc-200' : 'text-black'}`}>
                    {elapsed.toFixed(1)}s EXPOSING
                  </span>
                </>
              ) : mode === 'inpaint' ? (
                <>
                  <Paintbrush className="w-3.5 h-3.5 text-amber-400" />
                  <span>Generate Inpaint with Prompt</span>
                  <span className="kbd-shortcut ml-auto font-mono text-[10px] text-zinc-500">⌘↵</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-black stroke-[2.2]" />
                  <span className="font-bold tracking-tight">RENDER CREATION</span>
                  <span className="kbd-shortcut ml-auto bg-black/20 text-black/90 border-black/30 font-bold">⌘↵</span>
                </>
              )}
            </button>
          </div>
        </aside>

        {/* ================================================================= */}
        {/* CENTER COLUMN: STAGE & CANVAS VIEWPORT                            */}
        {/* ================================================================= */}
        <main className="mj-col-center">
          {/* Main Stage Display Area */}
          <div
            className="flex-1 flex items-center justify-center p-6 relative overflow-hidden select-none"
            onWheel={handleWheel}
            onMouseDown={(e) => {
              // Enable canvas panning when zoomed in or middle clicked
              if ((zoom > 1 && !isDraggingSplit) || e.button === 1) {
                e.preventDefault()
                setIsPanning(true)
                setPanStart({ x: e.clientX - pan.x, y: e.clientY - pan.y })
              }
            }}
            style={{
              cursor: isPanning ? 'grabbing' : zoom > 1 ? 'grab' : 'default',
            }}
          >
            {/* Floating View Mode Switcher (Visible when Source + Result are present) */}
            {sourceImage && activeImgSrc && !loading && (
              <div className="absolute top-4 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1 p-1 rounded-full bg-[#0d0f17]/95 backdrop-blur-md border border-white/[0.08] shadow-2xl text-xs font-mono">
                <button
                  type="button"
                  onClick={() => setViewMode('single')}
                  className={`px-3 py-1 rounded-full transition-all ${
                    viewMode === 'single'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35 font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  Result Only
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('split')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full transition-all ${
                    viewMode === 'split'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35 font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Split className="w-3.5 h-3.5 stroke-[2.2]" />
                  Split Compare
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('side-by-side')}
                  className={`flex items-center gap-1.5 px-3 py-1 rounded-full transition-all ${
                    viewMode === 'side-by-side'
                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/35 font-semibold shadow-sm'
                      : 'text-zinc-400 hover:text-white'
                  }`}
                >
                  <Columns2 className="w-3.5 h-3.5 stroke-[2.2]" />
                  Side-by-Side
                </button>
              </div>
            )}

            {/* Floating Zoom & Pan HUD (Visible when image is loaded on canvas) */}
            {displayCanvasImgSrc && !loading && (
              <div className="absolute bottom-4 right-4 z-30 flex items-center gap-1 p-1 rounded-full bg-[#0d0f17]/90 backdrop-blur-md border border-white/[0.08] shadow-lg text-xs font-mono text-zinc-300">
                <button
                  type="button"
                  onClick={handleZoomOut}
                  disabled={zoom <= 0.5}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  title="Zoom Out (Ctrl + Scroll Down)"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleResetZoom}
                  className="px-2 py-0.5 text-[11px] font-semibold text-amber-400 hover:text-amber-300 transition-colors tabular-nums"
                  title="Click to Reset Zoom (100%)"
                >
                  {Math.round(zoom * 100)}%
                </button>
                <button
                  type="button"
                  onClick={handleZoomIn}
                  disabled={zoom >= 3}
                  className="w-7 h-7 rounded-full flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-30 disabled:pointer-events-none transition-colors"
                  title="Zoom In (Ctrl + Scroll Up)"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* If Generating: Amber Darkroom Exposure Latent Animation */}
            {loading ? (
              <div className="flex flex-col items-center justify-center gap-5 relative z-20">
                <div className="relative flex items-center justify-center">
                  <div className="w-24 h-24 rounded-full border border-white/[0.08] border-t-amber-400 animate-spin absolute" />
                  <div className="w-16 h-16 rounded-full bg-[#12151f] border border-amber-500/25 flex items-center justify-center shadow-[0_0_24px_rgba(245,158,11,0.22)]">
                    <Aperture className="w-7 h-7 text-amber-400 stroke-[2] animate-pulse" />
                  </div>
                </div>

                <div className="flex flex-col items-center text-center gap-1.5">
                  <span className="text-sm font-semibold font-display text-zinc-100 tracking-wide">
                    Exposing Neural Latents
                  </span>
                  <span className="text-xs text-zinc-400 font-mono">
                    {modelDisplayName} • {selectedRatio} • {steps} steps
                  </span>
                  <div className="mt-1 text-2xl font-mono text-amber-400 font-bold tabular-nums">
                    {elapsed.toFixed(1)}s
                  </div>
                </div>
              </div>
            ) : displayCanvasImgSrc ? (
              /* Canvas Viewport with Zoom/Pan Matrix */
              <div
                className="relative group max-w-full max-h-full flex items-center justify-center transition-transform"
                style={{
                  transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
                  transformOrigin: 'center center',
                  transition: isPanning ? 'none' : 'transform 0.12s ease-out',
                }}
              >
                {/* 1. SPLIT COMPARISON VIEW */}
                {viewMode === 'split' && sourceImage ? (
                  <div
                    ref={splitStageRef}
                    className="mj-canvas-frame relative select-none cursor-ew-resize overflow-hidden"
                    style={{
                      maxWidth: 'min(90vw, 840px)',
                      maxHeight: 'min(76vh, 700px)',
                    }}
                    onMouseDown={(e) => {
                      if (e.button === 0) {
                        setIsDraggingSplit(true)
                        handleSplitDrag(e.clientX)
                      }
                    }}
                    onTouchStart={(e) => {
                      setIsDraggingSplit(true)
                      handleSplitDrag(e.touches[0].clientX)
                    }}
                  >
                    {/* Background Layer: Original (Before) */}
                    <img
                      src={sourceImage}
                      alt="Original source"
                      className="w-full h-full object-contain block max-h-[72vh] pointer-events-none select-none"
                    />
                    <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-mono font-medium text-zinc-300 pointer-events-none z-10">
                      ORIGINAL
                    </div>

                    {/* Foreground Layer: Result (After) with Polygon Clip */}
                    <div
                      className="absolute inset-0 pointer-events-none overflow-hidden"
                      style={{
                        clipPath: `polygon(${splitPos}% 0, 100% 0, 100% 100%, ${splitPos}% 100%)`,
                      }}
                    >
                      <img
                        src={activeImgSrc || ''}
                        alt="Generated result"
                        className="w-full h-full object-contain block max-h-[72vh] pointer-events-none select-none"
                      />
                      <div className="absolute top-3 right-3 px-2 py-0.5 rounded bg-amber-950/80 backdrop-blur-md border border-amber-400/30 text-[10px] font-mono font-medium text-amber-300 pointer-events-none z-10">
                        EXPOSURE
                      </div>
                    </div>

                    {/* Draggable Divider Line & Knob */}
                    <div
                      className="absolute top-0 bottom-0 w-0.5 bg-amber-400 z-30 pointer-events-none shadow-[0_0_12px_rgba(245,158,11,0.7)]"
                      style={{ left: `${splitPos}%` }}
                    >
                      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#0d1017] border border-amber-400/80 text-amber-400 flex items-center justify-center shadow-[0_4px_16px_rgba(0,0,0,0.8)] cursor-ew-resize pointer-events-auto">
                        <Split className="w-3.5 h-3.5 stroke-[2.2]" />
                      </div>
                    </div>

                    {/* Floating Actions Overlay */}
                    <div className="absolute top-3.5 right-3.5 mj-floating-toolbar opacity-0 group-hover:opacity-100 transition-opacity z-20 pointer-events-auto">
                      <button
                        type="button"
                        onClick={() => handleDownload()}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors"
                        title="Download Image"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                        title="Copy Prompt"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>
                ) : viewMode === 'side-by-side' && sourceImage ? (
                  /* 2. DUAL SIDE-BY-SIDE VIEW */
                  <div className="flex items-center gap-4 max-w-[94vw] max-h-[76vh]">
                    {/* Left: Original */}
                    <div className="mj-canvas-frame relative flex-1">
                      <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-black/70 backdrop-blur-md border border-white/10 text-[10px] font-mono font-medium text-zinc-300 z-10">
                        ORIGINAL (BEFORE)
                      </div>
                      <img
                        src={sourceImage}
                        alt="Original source"
                        className="w-full h-full object-contain block max-h-[70vh] pointer-events-none select-none"
                      />
                    </div>

                    {/* Right: Generated Result */}
                    <div className="mj-canvas-frame relative flex-1">
                      <div className="absolute top-3 left-3 px-2 py-0.5 rounded bg-amber-950/80 backdrop-blur-md border border-amber-400/30 text-[10px] font-mono font-medium text-amber-300 z-10">
                        EXPOSURE (AFTER)
                      </div>
                      <img
                        src={activeImgSrc || ''}
                        alt="Generated result"
                        className="w-full h-full object-contain block max-h-[70vh] pointer-events-none select-none"
                      />
                      {/* Floating Action Bar */}
                      <div className="absolute top-3.5 right-3.5 mj-floating-toolbar opacity-0 group-hover:opacity-100 transition-opacity z-20">
                        <button
                          type="button"
                          onClick={() => handleDownload()}
                          className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors"
                          title="Download Image"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={handleCopyPrompt}
                          className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                          title="Copy Prompt"
                        >
                          {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  /* 3. SINGLE CANVAS VIEW (Standard Pro Studio View) */
                  <div
                    className="mj-canvas-frame relative"
                    style={{
                      maxWidth: 'min(90vw, 840px)',
                      maxHeight: 'min(76vh, 700px)',
                    }}
                  >
                    <img
                      src={displayCanvasImgSrc || ''}
                      alt={prompt}
                      className={`w-full h-full object-contain block max-h-[72vh] transition-all duration-300 ${
                        isBlurred ? 'blur-sm grayscale' : ''
                      }`}
                    />

                    {/* Inpaint Mode: Floating Precision Inpainting HUD */}
                    {mode === 'inpaint' && (
                      <div className="absolute top-3.5 left-1/2 -translate-x-1/2 mj-floating-toolbar px-3 py-1.5 flex items-center gap-2 z-30 shadow-2xl backdrop-blur-xl border border-white/[0.1] bg-[#0d0f15]/90 rounded-full text-xs animate-in fade-in zoom-in-95 duration-200">
                        {/* Tool: Brush vs Eraser */}
                        <div className="flex items-center gap-1 bg-white/[0.04] p-0.5 rounded-lg border border-white/[0.06]">
                          <button
                            type="button"
                            onClick={() => setBrushMode('brush')}
                            className={`px-2 py-1 rounded text-xs flex items-center gap-1 font-medium transition-all ${
                              brushMode === 'brush'
                                ? 'bg-amber-500 text-black shadow-sm font-semibold'
                                : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                            title="Brush Mask [B]"
                          >
                            <Paintbrush className="w-3.5 h-3.5" />
                            <span>Brush</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setBrushMode('eraser')}
                            className={`px-2 py-1 rounded text-xs flex items-center gap-1 font-medium transition-all ${
                              brushMode === 'eraser'
                                ? 'bg-amber-500 text-black shadow-sm font-semibold'
                                : 'text-zinc-400 hover:text-zinc-200'
                            }`}
                            title="Eraser [E]"
                          >
                            <Eraser className="w-3.5 h-3.5" />
                            <span>Eraser</span>
                          </button>
                        </div>

                        <div className="h-4 w-px bg-white/[0.1]" />

                        {/* Brush Size Adjustment */}
                        <div className="flex items-center gap-1 text-zinc-300">
                          <span className="text-[11px] text-zinc-400">Size:</span>
                          <span className="font-mono text-amber-400 text-xs tabular-nums w-8 text-center">{brushSize}px</span>
                          <div className="flex items-center gap-0.5">
                            <button
                              type="button"
                              onClick={() => setBrushSize((s) => Math.max(8, s - 4))}
                              className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]"
                              title="Decrease Brush [ [ ]"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setBrushSize((s) => Math.min(100, s + 4))}
                              className="p-1 rounded text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.05]"
                              title="Increase Brush [ ] ]"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>

                        <div className="h-4 w-px bg-white/[0.1]" />

                        {/* Undo Stroke */}
                        <button
                          type="button"
                          disabled={!canUndoMask}
                          onClick={handleUndoMask}
                          className={`p-1.5 rounded-full transition-colors ${
                            canUndoMask
                              ? 'text-zinc-300 hover:text-amber-400 hover:bg-white/[0.08]'
                              : 'text-zinc-600 cursor-not-allowed'
                          }`}
                          title="Undo Stroke [Ctrl+Z]"
                        >
                          <Undo2 className="w-3.5 h-3.5" />
                        </button>

                        {/* Invert Mask */}
                        <button
                          type="button"
                          onClick={handleInvertMask}
                          className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.08] transition-colors"
                          title="Invert Mask Area"
                        >
                          <FlipHorizontal className="w-3.5 h-3.5" />
                        </button>

                        {/* Toggle Mask Visibility */}
                        <button
                          type="button"
                          onClick={() => setMaskVisible(!maskVisible)}
                          className={`p-1.5 rounded-full transition-colors ${
                            maskVisible ? 'text-amber-400 bg-amber-500/10' : 'text-zinc-500 hover:text-zinc-300'
                          }`}
                          title={maskVisible ? 'Hide Mask Overlay' : 'Show Mask Overlay'}
                        >
                          {maskVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>

                        {/* Clear Mask */}
                        <button
                          type="button"
                          onClick={handleClearMask}
                          className="p-1.5 rounded-full text-zinc-400 hover:text-red-400 hover:bg-white/[0.08] transition-colors"
                          title="Clear Mask"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>

                        <div className="h-4 w-px bg-white/[0.1]" />

                        {/* Smart Content-Aware Erase Action */}
                        <button
                          type="button"
                          onClick={handleSmartErase}
                          disabled={!maskImage || isErasing}
                          className="px-3 py-1 bg-amber-500 hover:bg-amber-400 active:scale-95 text-black font-semibold rounded-full shadow-[0_0_12px_rgba(245,158,11,0.35)] flex items-center gap-1.5 transition-all text-xs disabled:opacity-40 disabled:pointer-events-none cursor-pointer"
                          title="Erase brushed object/text seamlessly using Content-Aware Fill"
                        >
                          {isErasing ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <Sparkles className="w-3.5 h-3.5 stroke-[2.2]" />
                          )}
                          <span>Erase Object</span>
                        </button>
                      </div>
                    )}

                    {/* Paintable Mask Canvas Overlay */}
                    {mode === 'inpaint' && (
                      <canvas
                        ref={inpaintCanvasRef}
                        width={width}
                        height={height}
                        onMouseDown={startDrawing}
                        onMouseUp={stopDrawing}
                        onMouseLeave={stopDrawing}
                        onMouseMove={draw}
                        onTouchStart={startDrawing}
                        onTouchEnd={stopDrawing}
                        onTouchMove={draw}
                        style={{ opacity: maskVisible ? 1 : 0 }}
                        className="absolute inset-0 w-full h-full cursor-crosshair z-10 touch-none transition-opacity duration-150"
                      />
                    )}

                    {/* Floating Action Bar (Top Right) */}
                    <div className="absolute top-3.5 right-3.5 mj-floating-toolbar opacity-0 group-hover:opacity-100 transition-opacity z-20">
                      <button
                        type="button"
                        onClick={() => handleDownload()}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-white hover:bg-white/[0.1] transition-colors"
                        title="Download Image"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyImage}
                        disabled={copyingImage}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                        title="Copy Image to Clipboard (PNG)"
                      >
                        {copyingImage ? <Loader2 className="w-4 h-4 animate-spin text-amber-400" /> : <ClipboardCopy className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseCurrentImageAsSource('inpaint')}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                        title="Retouch with Inpaint"
                      >
                        <Paintbrush className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseCurrentImageAsSource('upscale')}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                        title="8K Ultra Upscale"
                      >
                        <Maximize2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetUrl = imageDetails?.url
                          if (!targetUrl) return
                          localStorage.setItem(
                            'opencanva_pending_design_image',
                            JSON.stringify({ url: targetUrl, prompt })
                          )
                          navigate('/design')
                        }}
                        className="px-2.5 py-1 rounded-full bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white text-[11px] font-bold flex items-center gap-1 hover:opacity-90 transition-opacity cursor-pointer"
                        title="Open in Canva Design Studio"
                      >
                        <Palette className="w-3.5 h-3.5" />
                        <span>Design</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleUseCurrentImageAsSource('img2img')}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                        title="Create Variation (Img2Img)"
                      >
                        <Layers className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={handleCopyPrompt}
                        className="p-1.5 rounded-full text-zinc-300 hover:text-amber-400 hover:bg-white/[0.1] transition-colors"
                        title="Copy Prompt"
                      >
                        {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                      </button>
                      <button
                        type="button"
                        onClick={handleDelete}
                        className="p-1.5 rounded-full text-zinc-400 hover:text-red-400 hover:bg-white/[0.1] transition-colors"
                        title="Clear Stage"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Floating Telemetry Badge (Bottom Left) */}
                    <div className="absolute bottom-3.5 left-3.5 mj-floating-toolbar px-3 py-1 text-[11px] text-zinc-300 font-mono opacity-0 group-hover:opacity-100 transition-opacity z-20">
                      <span className="text-amber-400 font-semibold">{selectedRatio}</span>
                      <span>•</span>
                      <span className="text-zinc-400">{modelDisplayName}</span>
                      <span>•</span>
                      <span className="text-zinc-500 tabular-nums">SEED: {seed}</span>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Empty Stage: Optical Darkroom Viewport */
              <div className="flex flex-col items-center justify-center text-center max-w-xl mx-auto gap-4 relative z-20">
                {/* Viewfinder Optical Calipers in Corners */}
                <div className="absolute -top-10 -left-10 font-mono text-[10px] text-zinc-600 select-none hidden lg:flex items-center gap-1.5">
                  <span className="text-amber-500/60">+</span>
                  <span>OPTICS: READY</span>
                </div>
                <div className="absolute -top-10 -right-10 font-mono text-[10px] text-zinc-600 select-none hidden lg:flex items-center gap-1.5">
                  <span>TELEMETRY: 1:1</span>
                  <span className="text-amber-500/60">+</span>
                </div>

                <div className="w-16 h-16 rounded-2xl bg-amber-500/10 border border-amber-500/25 flex items-center justify-center shadow-[0_0_35px_rgba(245,158,11,0.2)]">
                  <Aperture className="w-8 h-8 text-amber-400 stroke-[2.2]" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <h1 className="text-2xl sm:text-3xl font-bold font-display text-white tracking-tight">
                    Neural Darkroom Studio
                  </h1>
                  <p className="text-xs sm:text-sm text-zinc-400 max-w-md mx-auto leading-relaxed text-pretty">
                    Craft gallery-grade generative photography, cinematic concept art, and high-fidelity visuals. Select a starting recipe or type your prompt on the left.
                  </p>
                </div>

                {/* Starter Prompt Inspiration Cards */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 w-full pt-3">
                  {inspirationPrompts.map((item, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => setPrompt(item.text)}
                      className="p-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.05] border border-white/[0.06] hover:border-amber-500/40 text-left transition-all cursor-pointer flex flex-col gap-1.5 group hover:shadow-[0_4px_20px_rgba(245,158,11,0.08)]"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-zinc-200 group-hover:text-amber-300 transition-colors">
                          {item.title}
                        </span>
                        <span className="text-[9.5px] font-mono text-amber-400 bg-amber-500/10 px-1.5 py-0.5 rounded border border-amber-500/20">
                          {item.tag}
                        </span>
                      </div>
                      <p className="text-[11px] text-zinc-400 line-clamp-2 leading-relaxed">
                        {item.text}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Filmstrip History Reel */}
          {historyItems.length > 0 && (
            <div className="filmstrip-reel">
              <div className="flex items-center gap-2 flex-shrink-0 mr-1">
                <span className="w-1.5 h-1.5 rounded-full bg-amber-400" />
                <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-widest">
                  RECENT ({historyItems.length}):
                </span>
              </div>
              <div className="flex items-center gap-2">
                {historyItems.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleLoadFromHistory(item)}
                    className={`film-thumb ${activeImgSrc === item.url ? 'active' : ''}`}
                    title={item.prompt}
                  >
                    <img src={item.url} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </main>

        {/* ================================================================= */}
        {/* RIGHT COLUMN: PARAMETERS & OPTICS INSPECTOR                      */}
        {/* ================================================================= */}
        <aside className={`mj-col-right ${collapseRight ? 'collapsed' : ''}`}>
          {/* Inspector Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-semibold uppercase tracking-wider font-mono text-zinc-300">
                Optics & Inspector
              </span>
            </div>
          </div>

          {/* Model / Synthesis Engine Selection */}
          <div className="mj-glass-card flex flex-col gap-2">
            <span className="text-xs text-zinc-300 font-medium">Neural Engine</span>
            <div className="relative">
              <select
                value={model}
                onChange={(e) => setModel(e.target.value)}
                className="w-full bg-black/50 border border-white/[0.09] rounded-xl px-3 py-2 text-xs text-zinc-200 outline-none focus:border-amber-500/50 appearance-none cursor-pointer pr-8 font-medium transition-colors"
              >
                {availableModels.map((m) => (
                  <option key={m.id} value={m.id} className="bg-zinc-900 text-zinc-200">
                    {m.name}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Aspect Ratio Visual Proportions Grid */}
          <div className="mj-glass-card flex flex-col gap-2.5">
            <div className="flex items-center justify-between text-xs text-zinc-300 font-medium">
              <span>Aspect Ratio</span>
              <span className="font-mono text-amber-400 text-[11px] font-semibold tabular-nums">{selectedRatio}</span>
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {[
                { label: '1:1', name: 'Square', w: 12, h: 12 },
                { label: '16:9', name: 'Cinema', w: 16, h: 9 },
                { label: '9:16', name: 'Story', w: 9, h: 16 },
                { label: '4:3', name: 'Classic', w: 14, h: 10 },
                { label: '3:4', name: 'Portrait', w: 10, h: 14 },
                { label: '21:9', name: 'Ultra', w: 18, h: 7 },
              ].map((r) => {
                const isActive = selectedRatio === r.label
                return (
                  <button
                    key={r.label}
                    type="button"
                    onClick={() => onRatioChange(r.label)}
                    className={`mj-ratio-tile ${isActive ? 'active' : ''}`}
                  >
                    <span
                      className={`border rounded-[2px] transition-colors ${
                        isActive ? 'border-amber-400 bg-amber-400/20' : 'border-zinc-500 bg-white/[0.02]'
                      }`}
                      style={{ width: `${r.w}px`, height: `${r.h}px` }}
                    />
                    <span className="font-mono text-[10.5px] font-semibold">{r.label}</span>
                    <span className="text-[9px] text-zinc-500">{r.name}</span>
                  </button>
                )
              })}
            </div>
          </div>

          {/* Inference Steps Slider */}
          <div className="mj-glass-card flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">Inference Steps</span>
              <span className="font-mono text-amber-400 font-semibold px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] tabular-nums">
                {steps}
              </span>
            </div>
            <input
              type="range"
              min="4"
              max="50"
              step="1"
              value={steps}
              onChange={(e) => setSteps(Number.parseInt(e.target.value, 10))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
              <span>Fast (4)</span>
              <span>Quality (50)</span>
            </div>
          </div>

          {/* Guidance Scale (CFG) Slider */}
          <div className="mj-glass-card flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">Guidance Scale (CFG)</span>
              <span className="font-mono text-amber-400 font-semibold px-2 py-0.5 rounded bg-amber-500/10 border border-amber-500/20 text-[11px] tabular-nums">
                {guidanceScale.toFixed(1)}
              </span>
            </div>
            <input
              type="range"
              min="1.0"
              max="20.0"
              step="0.5"
              value={guidanceScale}
              onChange={(e) => setGuidanceScale(Number.parseFloat(e.target.value))}
              className="w-full accent-amber-400 cursor-pointer"
            />
            <div className="flex justify-between text-[10px] text-zinc-500 font-mono">
              <span>Creative (1.0)</span>
              <span>Strict (20.0)</span>
            </div>
          </div>

          {/* Seed Randomization */}
          <div className="mj-glass-card flex flex-col gap-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-zinc-300 font-medium">Generation Seed</span>
              <button
                type="button"
                onClick={() => setIsRandomSeed(!isRandomSeed)}
                className={`text-[10.5px] font-mono px-2 py-0.5 rounded-full border transition-all ${
                  isRandomSeed
                    ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                    : 'bg-white/[0.04] text-zinc-400 border-white/[0.08]'
                }`}
              >
                {isRandomSeed ? 'Randomize: ON' : 'Fixed'}
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <input
                type="number"
                disabled={isRandomSeed}
                value={seed}
                onChange={(e) => setSeed(Number.parseInt(e.target.value, 10) || 0)}
                className="flex-1 bg-black/40 border border-white/[0.08] rounded-xl px-3 py-1.5 text-xs text-zinc-200 font-mono disabled:opacity-40 outline-none tabular-nums"
              />
              <button
                type="button"
                onClick={handleRandomizeSeed}
                className="p-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.08] text-zinc-400 hover:text-zinc-200 transition-colors"
                title="Roll New Seed"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Watermark Toggle */}
          <div className="mj-glass-card flex items-center justify-between">
            <div className="flex flex-col">
              <span className="text-xs text-zinc-300 font-medium">OpenCanva Signature Mark</span>
              <span className="text-[10px] text-zinc-500">Subtle corner watermark</span>
            </div>
            <button
              type="button"
              onClick={handleToggleWatermark}
              className={`text-xs px-3 py-1 rounded-full border transition-all ${
                watermark
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 font-medium'
                  : 'bg-white/[0.04] text-zinc-500 border-white/[0.08]'
              }`}
            >
              {watermark ? 'Enabled' : 'Disabled'}
            </button>
          </div>

          {/* Quick Settings Shortcut */}
          <button
            type="button"
            onClick={() => setShowSettings(true)}
            className="w-full py-2 px-3 rounded-xl bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] text-xs text-zinc-400 hover:text-zinc-200 flex items-center justify-center gap-2 transition-colors mt-auto"
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Advanced API & Model Config</span>
          </button>
        </aside>
      </div>

      {/* Feature Modals */}
      <SettingsModal
        isOpen={showSettings}
        onClose={() => setShowSettings(false)}
        provider={provider}
        model={model}
        currentToken={currentToken}
        availableModels={availableModels}
        setProvider={setProvider}
        setModel={setModel}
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
      <OpenAIModal
        open={showOpenAIModal}
        onClose={() => setShowOpenAIModal(false)}
      />
      <ImageHistory
        open={showHistory}
        onClose={() => setShowHistory(false)}
        onSelect={(item) => {
          handleLoadFromHistory(item)
          setShowHistory(false)
        }}
      />
    </div>
  )
}
