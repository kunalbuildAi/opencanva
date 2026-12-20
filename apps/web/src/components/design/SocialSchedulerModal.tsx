import { Calendar, Check, Clock, Copy, Download, Loader2, Send, Sparkles, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { getApiBaseUrl } from '@/lib/api'
import { renderPageToDataUrl, triggerDownload } from '@/lib/designExport'
import type { DesignPage } from '@/stores/designStore'

interface ScheduledPost {
  id: string
  title: string
  platform: 'Instagram' | 'X / Twitter' | 'LinkedIn' | 'TikTok' | 'Facebook'
  caption: string
  scheduledAt: string
  status: 'scheduled' | 'sent'
  thumbnail?: string
}

const STORAGE_KEY = 'pixza_social_scheduled_posts'

function loadQueue(): ScheduledPost[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : []
  } catch {
    return []
  }
}

function saveQueue(items: ScheduledPost[]) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items.slice(0, 20)))
  } catch {
    // Ignore quota errors
  }
}

interface SocialSchedulerModalProps {
  isOpen: boolean
  onClose: () => void
  activePage: DesignPage | undefined
  canvasWidth: number
  canvasHeight: number
  title: string
}

const PLATFORMS: ScheduledPost['platform'][] = ['Instagram', 'X / Twitter', 'LinkedIn', 'TikTok', 'Facebook']

export function SocialSchedulerModal({
  isOpen,
  onClose,
  activePage,
  canvasWidth,
  canvasHeight,
  title,
}: SocialSchedulerModalProps) {
  const [platform, setPlatform] = useState<ScheduledPost['platform']>('Instagram')
  const [caption, setCaption] = useState('')
  const [scheduledAt, setScheduledAt] = useState(() => {
    const d = new Date(Date.now() + 3600 * 1000)
    return d.toISOString().slice(0, 16)
  })
  const [webhookUrl, setWebhookUrl] = useState(() => localStorage.getItem('pixza_social_webhook') || '')
  const [generatingCaption, setGeneratingCaption] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [queue, setQueue] = useState<ScheduledPost[]>(loadQueue)

  if (!isOpen) return null

  const handleGenerateCaption = async () => {
    setGeneratingCaption(true)
    try {
      const textContext = activePage?.elements
        .filter((e) => e.type === 'text' && e.text)
        .map((e) => e.text)
        .join(' | ')

      const res = await fetch(`${getApiBaseUrl()}/v1/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model: 'qwen-turbo',
          messages: [
            {
              role: 'system',
              content: `Write a punchy, high-engagement ${platform} post caption with 5 relevant hashtags based on the design details. Output only the caption and hashtags.`,
            },
            {
              role: 'user',
              content: `Design Title: ${title}. Text on canvas: ${textContext || 'Creative visual design'}`,
            },
          ],
          max_tokens: 220,
        }),
      })
      if (!res.ok) throw new Error('fallback')
      const json = await res.json()
      const generated = json.choices?.[0]?.message?.content?.trim()
      if (!generated) throw new Error('empty')
      setCaption(generated)
      toast.success(`Generated ${platform} caption!`)
    } catch {
      const fallback = `✨ ${title || 'Fresh off the canvas'} — designed in OpenCanva!\n\nWhat do you think of this look? 👇\n\n#design #graphicdesign #opencanva #opensource #creative`
      setCaption(fallback)
      toast.success('Composed ready-to-post caption!')
    } finally {
      setGeneratingCaption(false)
    }
  }

  const downloadIcsReminder = (postTitle: string, isoDate: string, desc: string) => {
    const dt = new Date(isoDate)
    const fmt = (d: Date) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')
    const end = new Date(dt.getTime() + 15 * 60000)
    const ics = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//OpenCanva//Design Studio//EN',
      'BEGIN:VEVENT',
      `UID:opencanva-${Date.now()}@opencanva.app`,
      `DTSTAMP:${fmt(new Date())}`,
      `DTSTART:${fmt(dt)}`,
      `DTEND:${fmt(end)}`,
      `SUMMARY:Publish ${platform} Post: ${postTitle}`,
      `DESCRIPTION:${desc.replace(/\n/g, '\\n')}`,
      'END:VEVENT',
      'END:VCALENDAR',
    ].join('\r\n')
    const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    triggerDownload(url, `schedule-${platform.toLowerCase().replace(/[^a-z]/g, '')}.ics`)
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const handleSchedulePost = async () => {
    if (!activePage || submitting) return
    setSubmitting(true)
    try {
      const dataUrl = await renderPageToDataUrl(activePage, canvasWidth, canvasHeight, 'png')
      let status: ScheduledPost['status'] = 'scheduled'

      if (webhookUrl.trim()) {
        localStorage.setItem('pixza_social_webhook', webhookUrl.trim())
        const res = await fetch(webhookUrl.trim(), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            title,
            platform,
            caption,
            scheduledAt,
            imageDataUrl: dataUrl,
          }),
        })
        if (!res.ok) throw new Error(`Webhook returned ${res.status}`)
        status = 'sent'
        toast.success(`Sent directly to ${platform} webhook!`)
      } else {
        toast.success(`Scheduled for ${platform}!`)
      }

      const item: ScheduledPost = {
        id: `post-${Date.now()}`,
        title: title || 'Untitled Design',
        platform,
        caption,
        scheduledAt,
        status,
        thumbnail: dataUrl,
      }
      const next = [item, ...queue]
      setQueue(next)
      saveQueue(next)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to schedule post')
    } finally {
      setSubmitting(false)
    }
  }

  const handleDownloadPostPack = async () => {
    if (!activePage) return
    const dataUrl = await renderPageToDataUrl(activePage, canvasWidth, canvasHeight, 'png')
    triggerDownload(dataUrl, `${(title || 'post').toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${platform.toLowerCase()}.png`)
    if (caption.trim()) {
      await navigator.clipboard.writeText(caption).catch(() => {})
    }
    downloadIcsReminder(title, scheduledAt, caption || title)
    toast.success('Downloaded PNG + Calendar (.ics) reminder & copied caption!')
  }

  const removeQueueItem = (id: string) => {
    const next = queue.filter((q) => q.id !== id)
    setQueue(next)
    saveQueue(next)
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl text-slate-900 overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div
          className="px-6 py-4 text-white flex items-center justify-between"
          style={{ background: 'linear-gradient(90deg, #00C4CC 0%, #5A32FA 55%, #7D2AE8 100%)' }}
        >
          <div className="flex items-center gap-2.5">
            <Calendar className="w-5 h-5" />
            <div>
              <h3 className="text-base font-extrabold leading-tight">Social Content Scheduler</h3>
              <p className="text-[11px] text-white/80">AI Captions, Webhook Auto-Post (Zapier/Make/Buffer) & Calendar Pack</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full hover:bg-white/20 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {/* Platform Pills */}
          <div>
            <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-2">Platform</label>
            <div className="flex flex-wrap gap-2">
              {PLATFORMS.map((p) => (
                <button
                  key={p}
                  type="button"
                  onClick={() => setPlatform(p)}
                  className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                    platform === p
                      ? 'bg-[#7D2AE8] text-white border-[#7D2AE8] shadow-sm'
                      : 'bg-slate-50 text-slate-700 border-slate-200 hover:border-[#7D2AE8]/50'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          {/* Caption + AI Generator */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider">Post Caption & Hashtags</label>
              <button
                type="button"
                onClick={handleGenerateCaption}
                disabled={generatingCaption}
                className="text-xs font-bold text-[#7D2AE8] hover:text-[#5A32FA] flex items-center gap-1 cursor-pointer"
              >
                {generatingCaption ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>AI Write Caption</span>
              </button>
            </div>
            <textarea
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={4}
              placeholder="Write your post caption or click AI Write Caption..."
              className="w-full rounded-xl border border-slate-200 p-3 text-xs focus:outline-none focus:ring-2 focus:ring-[#7D2AE8]/30"
            />
          </div>

          {/* Schedule Date & Webhook */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1.5">
                Schedule Date & Time
              </label>
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#7D2AE8]/30"
              />
            </div>

            <div>
              <label className="text-xs font-bold text-slate-600 uppercase tracking-wider block mb-1.5">
                Webhook URL (Optional: Zapier / Make / Buffer)
              </label>
              <input
                type="url"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                placeholder="https://hooks.zapier.com/..."
                className="w-full h-9 px-3 rounded-xl border border-slate-200 text-xs focus:outline-none focus:ring-2 focus:ring-[#00C4CC]/40"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleSchedulePost}
              disabled={submitting}
              className="flex-1 py-2.5 px-4 rounded-xl bg-gradient-to-r from-[#00C4CC] to-[#7D2AE8] text-white font-bold text-xs flex items-center justify-center gap-2 hover:opacity-95 cursor-pointer disabled:opacity-50"
            >
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>{webhookUrl.trim() ? 'Send to Webhook & Queue' : 'Add to Schedule Queue'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadPostPack}
              className="py-2.5 px-4 rounded-xl border border-slate-200 hover:border-[#7D2AE8] text-slate-800 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
              title="Download PNG + .ics Calendar Reminder + Copy Caption"
            >
              <Download className="w-4 h-4 text-[#7D2AE8]" />
              <span>Export Post Pack (.png + .ics)</span>
            </button>
          </div>

          {/* Scheduled Queue */}
          {queue.length > 0 && (
            <div className="pt-3 border-t border-slate-200 space-y-2">
              <div className="text-xs font-bold text-slate-600 uppercase tracking-wider">Scheduled Queue ({queue.length})</div>
              <div className="space-y-2 max-h-44 overflow-y-auto">
                {queue.map((item) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex items-center gap-3"
                  >
                    {item.thumbnail && (
                      <img src={item.thumbnail} alt="" className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0" />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-bold text-slate-800">{item.platform}</span>
                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#7D2AE8]/10 text-[#7D2AE8] font-semibold flex items-center gap-1">
                          {item.status === 'sent' ? <Check className="w-2.5 h-2.5" /> : <Clock className="w-2.5 h-2.5" />}
                          {item.status === 'sent' ? 'Sent to Webhook' : new Date(item.scheduledAt).toLocaleString()}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">{item.caption || item.title}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(item.caption || '')
                        toast.success('Caption copied')
                      }}
                      className="p-1.5 rounded hover:bg-slate-200 text-slate-500 cursor-pointer"
                      title="Copy caption"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => removeQueueItem(item.id)}
                      className="p-1.5 rounded hover:bg-red-100 text-slate-400 hover:text-red-600 cursor-pointer"
                      title="Remove"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
