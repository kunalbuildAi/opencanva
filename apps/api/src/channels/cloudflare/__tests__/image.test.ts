import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { cloudflareImage } from '../image'

describe('cloudflareImage', () => {
  const originalEnv = process.env

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn())
    process.env = { ...originalEnv }
    delete process.env.CLOUDFLARE_ACCOUNT_ID
    delete process.env.CLOUDFLARE_API_TOKEN
  })

  afterEach(() => {
    vi.unstubAllGlobals()
    process.env = originalEnv
  })

  it('parses accountId:apiToken, formats FLUX payload correctly, and handles JSON base64 result', async () => {
    const mockFetch = vi.mocked(fetch)

    mockFetch.mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'application/json' }),
      json: async () => ({
        result: { image: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' },
        success: true,
      }),
    } as unknown as Response)

    const result = await cloudflareImage.generate(
      {
        prompt: 'a futuristic city',
        model: '@cf/black-forest-labs/flux-1-schnell',
        width: 1024,
        height: 1024,
        steps: 6,
      },
      'my-cf-account-id:my-cf-api-token'
    )

    expect(mockFetch).toHaveBeenCalledTimes(1)
    const call = mockFetch.mock.calls[0]
    expect(call[0]).toBe(
      'https://api.cloudflare.com/client/v4/accounts/my-cf-account-id/ai/run/@cf/black-forest-labs/flux-1-schnell'
    )
    expect((call[1]?.headers as Record<string, string>)?.Authorization).toBe(
      'Bearer my-cf-api-token'
    )
    // Verify only prompt and steps were sent (no width, height, seed)
    const sentBody = JSON.parse(call[1]?.body as string)
    expect(sentBody).toEqual({
      prompt: 'a futuristic city',
      steps: 6,
    })
    expect(result.url).toBe(
      'data:image/jpeg;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
    )
  })

  it('handles binary image response for SDXL model', async () => {
    const mockFetch = vi.mocked(fetch)
    const fakeImageData = new Uint8Array([137, 80, 78, 71]) // PNG magic bytes

    mockFetch.mockResolvedValueOnce({
      ok: true,
      headers: new Headers({ 'content-type': 'image/png' }),
      arrayBuffer: async () => fakeImageData.buffer,
    } as unknown as Response)

    const result = await cloudflareImage.generate(
      {
        prompt: 'a scenic landscape',
        model: '@cf/stabilityai/stable-diffusion-xl-base-1.0',
        width: 1024,
        height: 1024,
        steps: 15,
      },
      'my-cf-account-id:my-cf-api-token'
    )

    expect(result.url).toContain('data:image/png;base64,')
  })

  it('throws authRequired error when no credentials provided', async () => {
    await expect(
      cloudflareImage.generate({
        prompt: 'test prompt',
        width: 1024,
        height: 1024,
      })
    ).rejects.toThrow(/Cloudflare Workers AI requires/)
  })
})
