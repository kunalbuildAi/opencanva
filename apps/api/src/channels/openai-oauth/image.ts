import { Errors } from '@z-image/shared'
import { MAX_INT32 } from '../../constants'
import type { ImageCapability, ImageRequest, ImageResult } from '../../core/types'
import { openaiOauthConfig } from './config'

interface OpenAIOAuthImageResponse {
  data?: Array<{
    url?: string
    b64_json?: string
  }>
  error?: {
    message?: string
    code?: string
    type?: string
  }
}

export const openaiOauthImage: ImageCapability = {
  async generate(request: ImageRequest, token?: string | null): Promise<ImageResult> {
    const model = request.model || 'gpt-image-2'
    const seed = request.seed ?? Math.floor(Math.random() * MAX_INT32)
    const size = `${request.width || 1024}x${request.height || 1024}`

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token?.trim() || 'openai-oauth'}`,
    }

    let response: Response
    try {
      response = await fetch(`${openaiOauthConfig.baseUrl}/images/generations`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          prompt: request.prompt,
          n: 1,
          size,
          response_format: 'b64_json',
        }),
      })
    } catch (err: any) {
      throw Errors.providerError(
        'OpenAI OAuth',
        `Cannot connect to ChatGPT proxy at ${openaiOauthConfig.baseUrl}. Please run "npx openai-oauth" in your terminal to turn your ChatGPT account into an AI API endpoint.`
      )
    }

    const data = (await response.json().catch(() => ({}))) as OpenAIOAuthImageResponse
    if (!response.ok) {
      const errorMsg = data.error?.message || `HTTP ${response.status}`
      if (response.status === 401) {
        throw Errors.authInvalid('OpenAI OAuth', errorMsg)
      }
      if (response.status === 429) {
        throw Errors.rateLimited('OpenAI OAuth')
      }
      throw Errors.providerError('OpenAI OAuth', errorMsg)
    }

    const item = data.data?.[0]
    let imageUrl: string | undefined
    if (item?.b64_json) {
      imageUrl = `data:image/png;base64,${item.b64_json}`
    } else if (item?.url) {
      imageUrl = item.url
    }

    if (!imageUrl) {
      throw Errors.generationFailed('OpenAI OAuth', 'No image returned from ChatGPT proxy')
    }

    return {
      url: imageUrl,
      seed,
      model,
    }
  },
}
