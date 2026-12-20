export interface VideoGenerateRequest {
  provider?: 'fal' | 'gitee' | 'huggingface'
  model?: string
  prompt: string
  imageUrl?: string
  duration?: '5' | '10' | number
  aspectRatio?: '16:9' | '9:16' | '1:1'
  width?: number
  height?: number
  seed?: number
}

export type VideoTaskStatus = 'pending' | 'processing' | 'success' | 'failed'

export interface VideoTaskResponse {
  taskId?: string
  status: VideoTaskStatus
  videoUrl?: string
  error?: string
  duration?: number
  model?: string
}

export interface OpenAIVideoResponse {
  created: number
  data: Array<{
    url: string
    video_url?: string
    duration?: number
    model?: string
    thumbnail_url?: string
  }>
}

export const VIDEO_NEGATIVE_PROMPT =
  'Vivid colors, overexposed, static, blurry details, subtitles, style, artwork, painting, image, still, overall grayish tone, worst quality, low quality, JPEG compression artifacts, ugly, incomplete, extra fingers, poorly drawn hands, poorly drawn face, deformed, disfigured, malformed limbs, fused fingers, still image, cluttered background, three legs, many people in the background, walking backward'

export const VIDEO_MODELS = {
  kling: 'fal-ai/kling-video/v1/standard/text-to-video',
  kling_i2v: 'fal-ai/kling-video/v1/standard/image-to-video',
  minimax: 'fal-ai/minimax-video',
  fast_svd: 'fal-ai/fast-svd',
  luma: 'fal-ai/luma-dream-machine',
  gitee: 'Wan2_2-I2V-A14B',
  huggingface: 'Wan2.1-I2V-14B',
} as const
