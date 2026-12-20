import { Handle, type NodeProps, Position } from '@xyflow/react'
import { ArrowUpRight, Download, Loader2, Sparkles, Trash2, Upload } from 'lucide-react'
import { memo, useState } from 'react'
import { toast } from 'sonner'
import { getApiBaseUrl } from '@/lib/api'
import { useFlowStore } from '@/stores/flowStore'

export interface UpscalerNodeData extends Record<string, unknown> {
  imageUrl?: string
  upscaledUrl?: string
  scale?: number
}

interface UpscalerNodeProps extends NodeProps {
  data: UpscalerNodeData
}

function UpscalerNodeComponent({ id, data, selected }: UpscalerNodeProps) {
  const [sourceImage, setSourceImage] = useState<string | null>(data.imageUrl || null)
  const [upscaledImage, setUpscaledImage] = useState<string | null>(data.upscaledUrl || null)
  const [scale, setScale] = useState<2 | 4>((data.scale === 4 ? 4 : 2) as 2 | 4)
  const [loading, setLoading] = useState(false)

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      setSourceImage(reader.result as string)
      setUpscaledImage(null)
    }
    reader.readAsDataURL(file)
  }

  const handleUpscale = async () => {
    const targetUrl = sourceImage || data.imageUrl
    if (!targetUrl) {
      toast.error('Connect an image node or upload a photo to upscale')
      return
    }

    setLoading(true)
    try {
      const baseUrl = getApiBaseUrl()
      const res = await fetch(`${baseUrl}/v1/images/upscale`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          image_url: targetUrl,
          scale,
        }),
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.error?.message || `Upscale failed (${res.status})`)
      }

      const json = await res.json()
      const returnedUrl = json.data?.[0]?.url
      if (!returnedUrl) throw new Error('No upscaled image URL returned')

      setUpscaledImage(returnedUrl)
      toast.success(`Image upscaled to ${scale}x clarity!`)
    } catch (err: any) {
      toast.error(err.message || 'Upscale failed')
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    const url = upscaledImage || sourceImage
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = `opencanva-upscale-${scale}x-${Date.now()}.png`
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  const displayImage = upscaledImage || sourceImage || data.imageUrl

  return (
    <div
      className={`relative rounded-3xl p-5 w-[340px] transition-all duration-300 bg-[#0c0e14]/95 border ${
        selected ? 'border-cyan-500/80 ring-2 ring-cyan-500/30 shadow-[0_0_35px_rgba(6,182,212,0.3)]' : 'border-white/[0.08] shadow-[0_16px_40px_rgba(0,0,0,0.7)]'
      } hover:border-cyan-400/40`}
      style={{ backdropFilter: 'blur(20px)' }}
    >
      <Handle type="target" position={Position.Top} className="!w-3.5 !h-3.5 !bg-cyan-500 !border-2 !border-[#0c0e14]" />

      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-cyan-500/15 border border-cyan-500/30 flex items-center justify-center shadow-inner">
            <ArrowUpRight className="w-4 h-4 text-cyan-400" />
          </div>
          <div>
            <div className="text-xs font-bold text-white tracking-wide flex items-center gap-1.5">
              <span>Clarity Upscaler</span>
              <span className="text-[9px] font-black uppercase tracking-widest text-cyan-300 bg-cyan-500/20 px-2 py-0.5 rounded-full border border-cyan-500/30">
                {scale}x Ultra-Res
              </span>
            </div>
            <div className="text-[10px] text-white/40">Neural Detail Reconstruction</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {upscaledImage && (
            <button
              onClick={handleDownload}
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-colors"
              title="Download Upscaled PNG"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => useFlowStore.getState().deleteCustomNode(id)}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 flex items-center justify-center transition-colors"
            title="Delete upscaler node"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Image Preview Box */}
      <div className="relative w-full aspect-square rounded-2xl overflow-hidden bg-black/60 border border-white/[0.06] mb-3 flex items-center justify-center group">
        {displayImage ? (
          <>
            <img src={displayImage} alt="Preview" className="w-full h-full object-cover rounded-2xl" />
            {upscaledImage && (
              <span className="absolute top-2.5 right-2.5 bg-cyan-500 text-black text-[9px] font-black px-2 py-0.5 rounded-full shadow-lg">
                Enhanced {scale}x
              </span>
            )}
          </>
        ) : loading ? (
          <div className="flex flex-col items-center gap-2 p-6 text-center">
            <Loader2 className="w-7 h-7 text-cyan-400 animate-spin" />
            <p className="text-xs font-semibold text-white/80">Reconstructing textures...</p>
          </div>
        ) : (
          <label className="flex flex-col items-center gap-2 p-6 text-center text-white/30 hover:text-white/60 cursor-pointer transition-colors w-full h-full justify-center">
            <Upload className="w-7 h-7" />
            <span className="text-[11px] font-medium">Connect node or click to upload</span>
            <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
          </label>
        )}
      </div>

      {/* Scale Selector & Button */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[10px] font-bold text-white/40 uppercase tracking-widest">Target Resolution</span>
          <div className="flex items-center bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
            {([2, 4] as const).map((s) => (
              <button
                key={s}
                onClick={() => setScale(s)}
                className={`px-3 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  scale === s ? 'bg-cyan-500 text-black shadow-md' : 'text-white/40 hover:text-white'
                }`}
              >
                {s}x Super-Res
              </button>
            ))}
          </div>
        </div>

        <button
          onClick={handleUpscale}
          disabled={loading || (!sourceImage && !data.imageUrl)}
          className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-cyan-500 to-teal-500 hover:from-cyan-400 hover:to-teal-400 text-black flex items-center justify-center gap-2 shadow-lg shadow-cyan-500/20 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Upscaling...
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5 fill-black" />
              Enhance Clarity ({scale}x)
            </>
          )}
        </button>
      </div>

      <Handle type="source" position={Position.Bottom} className="!w-3.5 !h-3.5 !bg-cyan-500 !border-2 !border-[#0c0e14]" />
    </div>
  )
}

export const UpscalerNode = memo(UpscalerNodeComponent)
