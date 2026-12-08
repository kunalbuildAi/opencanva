/**
 * OpenAI-Compatible Routes Tests (/v1)
 * Tests with mocked fetch - no real API calls
 */

import { ApiErrorCode } from '@z-image/shared'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../../app'

describe('OpenAI-compatible routes', () => {
  const app = createApp()

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('POST /v1/images/generations defaults to HuggingFace z-image-turbo', async () => {
    const mockFetch = vi.mocked(fetch)

    // Gradio queue
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ event_id: 'evt-1' }),
    } as Response)

    // Gradio result (SSE)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      text: async () => 'event: complete\ndata: [{"url":"https://hf.space/img.png"}, 42]\n\n',
    } as Response)

    const res = await app.request('/v1/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'a cat', size: '1024x1024' }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as { created: number; data: Array<{ url: string }> }
    expect(json.created).toBeTypeOf('number')
    expect(json.data[0]?.url).toBe('https://hf.space/img.png')

    expect(mockFetch.mock.calls[0]?.[0]).toContain('mrfakename-z-image-turbo.hf.space')
  })

  it('POST /v1/images/generations supports gitee/ model prefix + gitee: token', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ data: [{ url: 'https://example.com/gitee.png' }] }),
    } as Response)

    const res = await app.request('/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer gitee:test-api-key',
      },
      body: JSON.stringify({
        model: 'gitee/z-image-turbo',
        prompt: 'a bird',
        size: '1024x768',
        negative_prompt: 'blurry',
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as { data: Array<{ url: string }> }
    expect(json.data[0]?.url).toBe('https://example.com/gitee.png')

    expect(mockFetch).toHaveBeenCalledWith(
      'https://ai.gitee.com/v1/images/generations',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test-api-key',
        }),
      })
    )

    const body = JSON.parse((mockFetch.mock.calls[0]?.[1]?.body as string) || '{}')
    expect(body.width).toBe(1024)
    expect(body.height).toBe(768)
    expect(body.negative_prompt).toBe('blurry')
  })

  it('POST /v1/images/generations supports ms/ model prefix + ms: token', async () => {
    const mockFetch = vi.mocked(fetch)

    // submit
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ task_id: 'task-123' }),
    } as Response)

    // poll
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({ task_status: 'SUCCEED', output_images: ['https://example.com/ms.png'] }),
    } as Response)

    const res = await app.request('/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer ms:token-12345678',
      },
      body: JSON.stringify({
        model: 'ms/flux-2',
        prompt: 'a robot',
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as { data: Array<{ url: string }> }
    expect(json.data[0]?.url).toBe('https://example.com/ms.png')
  })

  it('POST /v1/images/generations rejects n != 1', async () => {
    const res = await app.request('/v1/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ prompt: 'a cat', n: 2 }),
    })

    expect(res.status).toBe(400)
    const json = (await res.json()) as { error?: { code?: string } }
    expect(json.error?.code).toBe(ApiErrorCode.INVALID_PARAMS)
  })

  it('GET /v1/models returns OpenAI-like list', async () => {
    const res = await app.request('/v1/models')
    expect(res.status).toBe(200)

    const json = (await res.json()) as { object: string; data: Array<{ id: string }> }
    expect(json.object).toBe('list')
    expect(json.data.map((m) => m.id)).toContain('z-image-turbo')
    expect(json.data.map((m) => m.id)).toContain('gitee/z-image-turbo')
    expect(json.data.map((m) => m.id)).toContain('ms/flux-2')
  })

  it('POST /v1/chat/completions returns OpenAI-like chat completion', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ generated_text: 'optimized prompt' }],
    } as Response)

    const res = await app.request('/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'hf/Qwen/Qwen2.5-72B-Instruct',
        messages: [
          { role: 'system', content: 'You are a prompt optimizer' },
          { role: 'user', content: 'a cat' },
        ],
        max_tokens: 100,
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as {
      object: string
      choices: Array<{ message: { content: string } }>
    }
    expect(json.object).toBe('chat.completion')
    expect(json.choices[0]?.message?.content).toBe('optimized prompt')
  })

  it('POST /v1/images/generations supports openai-oauth/gpt-image-2', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        data: [{ b64_json: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' }],
      }),
    } as Response)

    const res = await app.request('/v1/images/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai-oauth/gpt-image-2',
        prompt: 'a cosmic pizza',
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as { data: Array<{ url?: string; b64_json?: string }> }
    expect(json.data[0]?.url).toContain('data:image/png;base64,')
    expect(mockFetch).toHaveBeenCalledWith(
      'http://127.0.0.1:10531/v1/images/generations',
      expect.objectContaining({
        method: 'POST',
      })
    )
  })

  it('POST /v1/chat/completions supports openai-oauth/gpt-4o-mini', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        created: 1234567,
        model: 'gpt-4o-mini',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: 'Ultra-detailed cinematic pizza in outer space' },
            finish_reason: 'stop',
          },
        ],
      }),
    } as Response)

    const res = await app.request('/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'openai-oauth/gpt-4o-mini',
        messages: [{ role: 'user', content: 'optimize: cosmic pizza' }],
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as {
      choices: Array<{ message: { content: string } }>
    }
    expect(json.choices[0]?.message?.content).toBe('Ultra-detailed cinematic pizza in outer space')
    expect(mockFetch).toHaveBeenCalledWith(
      'http://127.0.0.1:10531/v1/chat/completions',
      expect.objectContaining({
        method: 'POST',
      })
    )
  })

  it('POST /v1/images/generations supports cf/ model prefix with FLUX parameter clamping', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        result: { image: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=' },
        success: true,
      }),
    } as Response)

    const res = await app.request('/v1/images/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer cf:test_acc_id:test_cf_token',
      },
      body: JSON.stringify({
        model: 'cf/@cf/black-forest-labs/flux-1-schnell',
        prompt: 'a cosmic dragon',
        size: '1024x1024',
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as { data: Array<{ url: string }> }
    expect(json.data[0]?.url).toContain('data:image/jpeg;base64,')
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.cloudflare.com/client/v4/accounts/test_acc_id/ai/run/@cf/black-forest-labs/flux-1-schnell',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test_cf_token',
        }),
        body: JSON.stringify({
          prompt: 'a cosmic dragon',
          steps: 4,
        }),
      })
    )
  })

  it('POST /v1/chat/completions supports cf/ model prefix + cf: token', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        result: { response: 'Enhanced prompt from Llama 3.1' },
        success: true,
      }),
    } as Response)

    const res = await app.request('/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer cf:test_acc_id:test_cf_token',
      },
      body: JSON.stringify({
        model: 'cf/@cf/meta/llama-3.1-8b-instruct',
        messages: [{ role: 'user', content: 'enhance this prompt' }],
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as { choices: Array<{ message: { content: string } }> }
    expect(json.choices[0]?.message?.content).toBe('Enhanced prompt from Llama 3.1')
    expect(mockFetch).toHaveBeenCalledWith(
      'https://api.cloudflare.com/client/v4/accounts/test_acc_id/ai/run/@cf/meta/llama-3.1-8b-instruct',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer test_cf_token',
        }),
      })
    )
  })

  it('POST /v1/videos/generations generates video with prompt via Fal', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        video: { url: 'https://fal.media/files/kling-video.mp4' },
      }),
    } as any)

    const app = createApp()
    const res = await app.request('/v1/videos/generations', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer fal:test_fal_key',
      },
      body: JSON.stringify({
        prompt: 'a cinematic drone shot of a futuristic cyberpunk city at neon sunset',
        duration: 5,
        aspect_ratio: '16:9',
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as any
    expect(json.data[0].url).toBe('https://fal.media/files/kling-video.mp4')
    expect(json.data[0].duration).toBe(5)
  })

  it('POST /v1/images/upscale enhances image resolution via Clarity upscaler', async () => {
    const mockFetch = vi.mocked(fetch)
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: async () => ({
        image: { url: 'https://fal.media/files/upscaled-2x.png' },
      }),
    } as any)

    const app = createApp()
    const res = await app.request('/v1/images/upscale', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer fal:test_fal_key',
      },
      body: JSON.stringify({
        image_url: 'https://fal.media/files/input.png',
        scale: 2,
      }),
    })

    expect(res.status).toBe(200)
    const json = (await res.json()) as any
    expect(json.data[0].url).toBe('https://fal.media/files/upscaled-2x.png')
    expect(json.data[0].scale).toBe(2)
  })
})
