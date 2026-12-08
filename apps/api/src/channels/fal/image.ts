import { Errors } from '@z-image/shared'
import { MAX_INT32 } from '../../constants'
import type { ImageCapability, ImageRequest, ImageResult } from '../../core/types'

const MODEL_MAP: Record<string, string> = {
  'pixza-ai': 'fal-ai/flux/schnell',
  'fal-ai/flux/schnell': 'fal-ai/flux/schnell',
  'fal-ai/flux/dev': 'fal-ai/flux/dev',
  'fal-ai/flux-realism': 'fal-ai/flux-realism',
  'fal-ai/recraft-v3': 'fal-ai/recraft-v3',
}

const DEFAULT_FAL_KEY =
  process.env.FAL_KEY ||
  'fal_sk_1f8a292c5dd540f7b462cbe86fd3e545:f815389079b4a9bb0fedfdbddd07b18c'

export const falImage: ImageCapability = {
  async generate(request: ImageRequest, token?: string | null): Promise<ImageResult> {
    const activeKey = token?.trim() || DEFAULT_FAL_KEY
    if (!activeKey) {
      throw Errors.authRequired('fal')
    }

    const seed = request.seed ?? Math.floor(Math.random() * MAX_INT32)
    const rawModel = request.model?.replace(/^(fal\/|fal-ai\/)/, '') || 'pixza-ai'

    let endpoint = MODEL_MAP[request.model || ''] || MODEL_MAP[rawModel] || (request.model?.startsWith('fal-ai/') ? request.model : 'fal-ai/flux/schnell')
    let body: Record<string, any> = {}

    if (request.pipeline === 'inpaint' || (request.imageUrl && request.maskUrl)) {
      endpoint = 'fal-ai/flux/inpaint'
      body = {
        prompt: request.prompt,
        image_url: request.imageUrl,
        mask_url: request.maskUrl,
        seed,
        enable_safety_checker: true,
      }
    } else if (request.pipeline === 'img2img' || (request.imageUrl && request.pipeline !== 'upscale')) {
      endpoint = 'fal-ai/flux/dev/image-to-image'
      body = {
        prompt: request.prompt,
        image_url: request.imageUrl,
        strength: request.strength ?? 0.75,
        num_inference_steps: request.steps || 28,
        seed,
        enable_safety_checker: true,
      }
    } else if (request.pipeline === 'upscale') {
      endpoint = 'fal-ai/clarity-upscaler'
      body = {
        image_url: request.imageUrl,
        upscale_factor: request.scale || 2,
        prompt: request.prompt || 'ultra high resolution 8k masterpiece',
      }
    } else {
      // Standard Text-to-Image
      body = {
        prompt: request.prompt,
        image_size: {
          width: request.width || 1024,
          height: request.height || 1024,
        },
        num_inference_steps:
          request.steps || (endpoint.includes('schnell') ? 4 : 28),
        seed,
        enable_safety_checker: true,
      }
      if (request.guidanceScale) {
        body.guidance_scale = request.guidanceScale
      }
      if (request.negativePrompt) {
        body.negative_prompt = request.negativePrompt
      }
    }

    const url = `https://fal.run/${endpoint}`

    const res = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Key ${activeKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    })

    if (!res.ok) {
      const errorText = await res.text()
      try {
        const errorJson = JSON.parse(errorText)
        const detail = errorJson.detail || errorJson.message || errorJson.error || ''
        if (detail.includes('TOP_UP') || detail.includes('User is locked')) {
          throw Errors.generationFailed(
            'fal',
            'Fal.ai account credit balance exhausted. Please top up your Fal.ai balance at fal.ai/dashboard/billing or enter your personal key in Settings.'
          )
        }
        if (res.status === 401 || res.status === 403) {
          throw Errors.authInvalid('fal', 'Invalid or unauthorized Fal.ai API key.')
        }
        throw Errors.providerError('fal', `Fal.ai generation failed (${res.status}): ${detail || errorText}`)
      } catch (err: any) {
        if (err?.code) throw err
        throw Errors.providerError('fal', `Fal.ai generation failed (${res.status}): ${errorText}`)
      }
    }

    const data: any = await res.json()

    if (!data.images || data.images.length === 0 || !data.images[0].url) {
      throw Errors.generationFailed('fal', 'Fal.ai returned empty image array.')
    }

    const firstImage = data.images[0]

    return {
      url: firstImage.url,
      seed: data.seed ?? seed,
      model: endpoint,
    }
  },
}
