import { Errors } from '@z-image/shared'
import { MAX_INT32 } from '../../constants'
import type { ImageCapability, ImageRequest, ImageResult } from '../../core/types'

let workersAiBinding: any = null

export function setCloudflareWorkersAiBinding(binding: any): void {
  workersAiBinding = binding
}

function arrayBufferToBase64(buffer: ArrayBuffer | ArrayBufferLike): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(buffer as any).toString('base64')
  }
  let binary = ''
  const bytes = new Uint8Array(buffer as ArrayBuffer)
  const len = bytes.byteLength
  for (let i = 0; i < len; i++) {
    binary += String.fromCharCode(bytes[i])
  }
  return btoa(binary)
}

export const cloudflareImage: ImageCapability = {
  async generate(request: ImageRequest, token?: string | null): Promise<ImageResult> {
    const seed = request.seed ?? Math.floor(Math.random() * MAX_INT32)
    const model = request.model?.startsWith('@cf/')
      ? request.model
      : '@cf/black-forest-labs/flux-1-schnell'

    const isFlux = model.includes('flux')

    const inputs: Record<string, any> = {
      prompt: request.prompt,
    }

    if (isFlux) {
      // Cloudflare's flux-1-schnell schema strictly enforces "additionalProperties": false
      // Only "prompt" and "steps" (1..8, default 4) are accepted.
      if (typeof request.steps === 'number') {
        inputs.steps = Math.min(8, Math.max(1, request.steps))
      } else {
        inputs.steps = 4
      }
    } else {
      // Standard diffusion models (SDXL, etc.)
      inputs.seed = seed
      if (request.steps) {
        inputs.num_steps = Math.min(20, Math.max(1, request.steps))
      }
      if (request.negativePrompt) {
        inputs.negative_prompt = request.negativePrompt
      }
      if (request.guidanceScale) {
        inputs.guidance = request.guidanceScale
      }
      if (request.width && request.height) {
        inputs.width = request.width
        inputs.height = request.height
      }
    }

    // 1. Try Cloudflare Workers AI native binding if running inside Cloudflare Worker
    if (workersAiBinding && typeof workersAiBinding.run === 'function') {
      try {
        const result = await workersAiBinding.run(model, inputs)

        let base64 = ''
        if (typeof result === 'string') {
          base64 = result.startsWith('data:') ? result : `data:image/jpeg;base64,${result}`
        } else if (result?.image) {
          base64 = result.image.startsWith('data:')
            ? result.image
            : `data:image/jpeg;base64,${result.image}`
        } else if (result instanceof ArrayBuffer) {
          base64 = `data:image/png;base64,${arrayBufferToBase64(result)}`
        } else if (result && typeof result.arrayBuffer === 'function') {
          const ab = await result.arrayBuffer()
          base64 = `data:image/png;base64,${arrayBufferToBase64(ab)}`
        } else if (result instanceof Uint8Array) {
          base64 = `data:image/png;base64,${arrayBufferToBase64(result.buffer)}`
        }

        if (base64) {
          return {
            url: base64,
            seed,
            model,
          }
        }
      } catch (err: any) {
        console.error('Cloudflare Worker AI binding error:', err)
        // If binding fails, try REST fallback if credentials exist
      }
    }

    // 2. Cloudflare REST API fallback
    let accountId =
      process.env.CLOUDFLARE_ACCOUNT_ID ||
      (typeof globalThis !== 'undefined' && (globalThis as any).__CF_ACCOUNT_ID__)
    let apiToken =
      process.env.CLOUDFLARE_API_TOKEN ||
      (typeof globalThis !== 'undefined' && (globalThis as any).__CF_API_TOKEN__)

    if (token) {
      if (token.includes(':')) {
        const parts = token.split(':')
        accountId = parts[0].trim() || accountId
        apiToken = parts.slice(1).join(':').trim() || apiToken
      } else {
        apiToken = token.trim() || apiToken
      }
    }

    if (accountId && apiToken) {
      const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(inputs),
      })

      if (!response.ok) {
        const errorText = await response.text().catch(() => 'Unknown error')
        throw Errors.providerError('Cloudflare Workers AI', errorText)
      }

      let base64 = ''
      const contentType = response.headers.get('content-type') || ''

      if (contentType.includes('application/json')) {
        const json: any = await response.json()
        if (json?.result?.image) {
          const raw = json.result.image
          base64 = raw.startsWith('data:') ? raw : `data:image/jpeg;base64,${raw}`
        } else if (json?.image) {
          const raw = json.image
          base64 = raw.startsWith('data:') ? raw : `data:image/jpeg;base64,${raw}`
        } else {
          throw Errors.providerError('Cloudflare Workers AI', JSON.stringify(json))
        }
      } else {
        const ab = await response.arrayBuffer()
        const mime = contentType || 'image/png'
        base64 = `data:${mime};base64,${arrayBufferToBase64(ab)}`
      }

      return {
        url: base64,
        seed,
        model,
      }
    }

    throw Errors.authRequired(
      'Cloudflare Workers AI requires your Cloudflare Account ID and API Token. Please configure both in Settings (BYOK) or deploy with [ai] binding.'
    )
  },
}
