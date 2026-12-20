import { Handle, type NodeProps, Position } from '@xyflow/react'
import { Download, Film, Loader2, Sparkles, Trash2, Video } from 'lucide-react'
import { memo, useState } from 'react'
import { toast } from 'sonner'
import { getApiBaseUrl } from '@/lib/api'
import { useFlowStore } from '@/stores/flowStore'

export interface VideoNodeData extends Record<string, unknown> {
  prompt?: string
  imageUrl?: string
  videoUrl?: string
  duration?: number
  aspectRatio?: '16:9' | '9:16' | '1:1'
  model?: string
  status?: 'idle' | 'generating' | 'success' | 'error'
  error?: string
}

interface VideoNodeProps extends NodeProps {
  data: VideoNodeData
}

function VideoNodeComponent({ id, data, selected }: VideoNodeProps) {
  const [prompt, setPrompt] = useState(data.prompt || '')
  const [duration, setDuration] = useState<5 | 10>(data.duration === 10 ? 10 : 5)
  const [aspectRatio, setAspectRatio] = useState<'16:9' | '9:16' | '1:1'>(data.aspectRatio || '16:9')
  const [videoUrl, setVideoUrl] = useState<string | null>(data.videoUrl || null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(data.error || null)

  const handleGenerate = async () => {
    if (!prompt.trim() && !data.imageUrl) {
      toast.error('Please enter a prompt or connect an input image')
      return
    }

    setLoading(true)
    setError(null)

    try {
      const baseUrl = getApiBaseUrl()
      const res = await fetch(`${baseUrl}/v1/videos/generations`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt: prompt.trim() || undefined,
          image_url: data.imageUrl || undefined,
          duration,
          aspect_ratio: aspectRatio,
        }),
      })

      if (!res.ok) {
        const errJson = await res.json().catch(() => ({}))
        throw new Error(errJson.error?.message || `Video generation failed (${res.status})`)
      }

      const json = await res.json()
      const returnedUrl = json.data?.[0]?.url || json.data?.[0]?.video_url
      if (!returnedUrl) throw new Error('No video URL returned')

      setVideoUrl(returnedUrl)
      toast.success('AI Video generated successfully!')
    } catch (err: any) {
      const msg = err.message || 'Video generation error'
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const handleDownload = () => {
    if (!videoUrl) return
    const a = document.createElement('a')
    a.href = videoUrl
    a.download = `opencanva-video-${Date.now()}.mp4`
    a.target = '_blank'
    document.body.appendChild(a)
    a.click()
    document.body.removeChild(a)
  }

  return (
    <div
      className={`relative rounded-3xl p-5 w-[360px] transition-all duration-300 bg-[#0c0e14]/95 border ${
        selected ? 'border-violet-500/80 ring-2 ring-violet-500/30 shadow-[0_0_35px_rgba(139,92,246,0.3)]' : 'border-white/[0.08] shadow-[0_16px_40px_rgba(0,0,0,0.7)]'
      } hover:border-violet-400/40`}
      style={{ backdropFilter: 'blur(20px)' }}
    >
      <Handle type="target" position={Position.Top} className="!w-3.5 !h-3.5 !bg-violet-500 !border-2 !border-[#0c0e14]" />

      {/* Header */}
      <div className="flex items-center justify-between mb-3.5">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shadow-inner">
            <Film className="w-4 h-4 text-violet-400" />
          </div>
          <div>
            <div className="text-xs font-bold text-white tracking-wide flex items-center gap-1.5">
              <span>Cinematic Video Node</span>
              <span className="text-[9px] font-black uppercase tracking-widest text-violet-300 bg-violet-500/20 px-2 py-0.5 rounded-full border border-violet-500/30">
                Kling / SVD
              </span>
            </div>
            <div className="text-[10px] text-white/40">Multi-Modal Motion Generator</div>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {videoUrl && (
            <button
              onClick={handleDownload}
              className="w-7 h-7 rounded-lg bg-white/5 hover:bg-white/15 text-white/70 hover:text-white flex items-center justify-center transition-colors"
              title="Download MP4"
            >
              <Download className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => useFlowStore.getState().deleteCustomNode(id)}
            className="w-7 h-7 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/40 hover:text-red-400 flex items-center justify-center transition-colors"
            title="Delete Video Node"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Video Preview or Placeholder */}
      <div className="relative w-full aspect-video rounded-2xl overflow-hidden bg-black/60 border border-white/[0.06] mb-3 flex items-center justify-center group">
        {videoUrl ? (
          <video
            src={videoUrl}
            controls
            autoPlay
            loop
            muted
            className="w-full h-full object-cover rounded-2xl"
          />
        ) : loading ? (
          <div className="flex flex-col items-center gap-2.5 p-6 text-center">
            <Loader2 className="w-7 h-7 text-violet-400 animate-spin" />
            <p className="text-xs font-semibold text-white/80">Synthesizing 60fps motion...</p>
            <p className="text-[10px] text-white/40">Neural interpolation & lighting pass</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2 p-6 text-center text-white/30 group-hover:text-white/50 transition-colors">
            <Video className="w-8 h-8 stroke-[1.5]" />
            <span className="text-[11px] font-medium">Ready to render video</span>
          </div>
        )}
      </div>

      {/* Controls */}
      <div className="space-y-2.5">
        <textarea
          value={prompt}
          onChange={(e) => setPrompt(e.target.value)}
          placeholder="Describe camera motion and scene animation..."
          rows={2}
          className="w-full text-xs bg-white/[0.04] border border-white/[0.08] rounded-xl p-2.5 text-white placeholder-white/25 focus:outline-none focus:border-violet-500/50 resize-none font-medium leading-relaxed"
        />

        <div className="flex items-center justify-between gap-2">
          {/* Duration Selector */}
          <div className="flex items-center bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
            {([5, 10] as const).map((d) => (
              <button
                key={d}
                onClick={() => setDuration(d)}
                className={`px-2.5 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  duration === d ? 'bg-violet-600 text-white shadow-md' : 'text-white/40 hover:text-white'
                }`}
              >
                {d}s
              </button>
            ))}
          </div>

          {/* Aspect Ratio Selector */}
          <div className="flex items-center bg-white/[0.04] p-1 rounded-xl border border-white/[0.06]">
            {(['16:9', '9:16', '1:1'] as const).map((ar) => (
              <button
                key={ar}
                onClick={() => setAspectRatio(ar)}
                className={`px-2 py-1 text-[10px] font-bold rounded-lg transition-all ${
                  aspectRatio === ar ? 'bg-violet-600 text-white shadow-md' : 'text-white/40 hover:text-white'
                }`}
              >
                {ar}
              </button>
            ))}
          </div>
        </div>

        {error && <p className="text-[11px] text-red-400 font-medium px-1">{error}</p>}

        <button
          onClick={handleGenerate}
          disabled={loading}
          className="w-full py-2.5 px-4 rounded-xl font-bold text-xs bg-gradient-to-r from-violet-600 to-indigo-600 hover:from-violet-500 hover:to-indigo-500 text-white flex items-center justify-center gap-2 shadow-lg shadow-violet-600/25 active:scale-[0.98] transition-all disabled:opacity-50"
        >
          {loading ? (
            <>
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
              Generating Video...
            </>
          ) : (
            <>
              <Sparkles className="w-3.5 h-3.5" />
              Render AI Video
            </>
          )}
        </button>
      </div>

      <Handle type="source" position={Position.Bottom} className="!w-3.5 !h-3.5 !bg-violet-500 !border-2 !border-[#0c0e14]" />
    </div>
  )
}

export const VideoNode = memo(VideoNodeComponent)
