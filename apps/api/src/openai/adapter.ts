import {
  Errors,
  type ProviderType,
  validateDimensions,
  validatePrompt,
  validateSteps,
} from '@z-image/shared'
import type { ImageRequest, ImageResult } from '../core/types'
import type { OpenAIImageRequest, OpenAIImageResponse } from './types'

export type OpenAIConvertedRequest = Pick<
  ImageRequest,
  | 'prompt'
  | 'negativePrompt'
  | 'width'
  | 'height'
  | 'steps'
  | 'seed'
  | 'guidanceScale'
  | 'imageUrl'
  | 'maskUrl'
  | 'strength'
  | 'scale'
  | 'pipeline'
>

export function parseSize(size?: string): { width: number; height: number } {
  if (!size) return { width: 1024, height: 1024 }

  const [w, h] = size.split('x').map((n) => Number.parseInt(n, 10))
  return {
    width: Number.isFinite(w) && w > 0 ? w : 1024,
    height: Number.isFinite(h) && h > 0 ? h : 1024,
  }
}

export function parseBearerToken(authHeader?: string): {
  providerHint?: ProviderType
  token?: string
} {
  if (!authHeader) return {}
  if (!authHeader.startsWith('Bearer ')) return {}

  const raw = authHeader.slice('Bearer '.length).trim()
  if (!raw) return {}

  if (raw.startsWith('gitee:')) {
    const token = raw.slice('gitee:'.length).trim()
    return token ? { providerHint: 'gitee', token } : {}
  }
  if (raw.startsWith('ms:')) {
    const token = raw.slice('ms:'.length).trim()
    return token ? { providerHint: 'modelscope', token } : {}
  }
  if (raw.startsWith('hf:')) {
    const token = raw.slice('hf:'.length).trim()
    return token ? { providerHint: 'huggingface', token } : {}
  }
  if (raw.startsWith('a4f:')) {
    const token = raw.slice('a4f:'.length).trim()
    return token ? { providerHint: 'a4f', token } : {}
  }
  if (raw.startsWith('cf:')) {
    const token = raw.slice('cf:'.length).trim()
    return token ? { providerHint: 'cloudflare', token } : {}
  }
  if (raw.startsWith('fal:')) {
    const token = raw.slice('fal:'.length).trim()
    return token ? { providerHint: 'fal', token } : {}
  }
  if (raw.startsWith('fal_sk_')) {
    return { providerHint: 'fal', token: raw }
  }

  return { token: raw }
}

export function convertRequest(req: OpenAIImageRequest): OpenAIConvertedRequest {
  const effectivePrompt = req.prompt || (req.pipeline === 'upscale' ? 'high-res detailed masterpiece' : '')
  const promptValidation = validatePrompt(effectivePrompt)
  if (!promptValidation.valid && req.pipeline !== 'upscale') {
    throw Errors.invalidPrompt(promptValidation.error || 'Invalid prompt')
  }

  const { width, height } = parseSize(req.size)
  const dimensionsValidation = validateDimensions(width, height)
  if (!dimensionsValidation.valid) {
    throw Errors.invalidDimensions(dimensionsValidation.error || 'Invalid dimensions')
  }

  const steps = req.steps ?? req.num_inference_steps ?? (req.quality === 'hd' ? 30 : undefined)
  if (steps !== undefined) {
    const stepsValidation = validateSteps(steps)
    if (!stepsValidation.valid) {
      throw Errors.invalidParams('steps', stepsValidation.error || 'Invalid steps')
    }
  }

  return {
    prompt: effectivePrompt,
    negativePrompt: req.negative_prompt,
    width,
    height,
    steps,
    seed: req.seed,
    guidanceScale: req.guidance_scale ?? req.cfg_scale,
    imageUrl: req.image_url || req.image,
    maskUrl: req.mask_url || req.mask,
    strength: req.strength,
    scale: req.scale,
    pipeline: req.pipeline,
  }
}

export function convertResponse(result: ImageResult): OpenAIImageResponse {
  return {
    created: Math.floor(Date.now() / 1000),
    data: [{ url: result.url }],
  }
}
