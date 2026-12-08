import { Errors } from '@z-image/shared'
import type { LLMCapability, LLMRequest, LLMResult } from '../../core/types'

let workersAiBinding: any = null

export function setCloudflareWorkersAiLlmBinding(binding: any): void {
  workersAiBinding = binding
}

export const cloudflareLLM: LLMCapability = {
  async complete(request: LLMRequest, token?: string | null): Promise<LLMResult> {
    const model = request.model?.startsWith('@cf/')
      ? request.model
      : '@cf/meta/llama-3.1-8b-instruct'

    const messages = []
    if (request.systemPrompt) {
      messages.push({ role: 'system', content: request.systemPrompt })
    }
    messages.push({ role: 'user', content: request.prompt })

    const payload = {
      messages,
      max_tokens: request.maxTokens || 1024,
      temperature: request.temperature ?? 0.7,
    }

    // 1. Native binding if available
    if (workersAiBinding && typeof workersAiBinding.run === 'function') {
      try {
        const result = await workersAiBinding.run(model, payload)
        const text =
          result?.response ||
          result?.choices?.[0]?.message?.content ||
          (typeof result === 'string' ? result : '')
        if (text) {
          return { content: text.trim(), model }
        }
      } catch (err) {
        console.error('Cloudflare Worker AI LLM binding error:', err)
      }
    }

    // 2. REST API fallback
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

    if (!accountId || !apiToken) {
      throw Errors.authRequired(
        'Cloudflare Workers AI LLM requires Cloudflare Account ID and API Token'
      )
    }

    const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/ai/run/${model}`
    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })

    if (!response.ok) {
      const errorText = await response.text().catch(() => 'Unknown error')
      throw Errors.providerError('Cloudflare Workers AI', errorText)
    }

    const data: any = await response.json()
    const content =
      data?.result?.response ||
      data?.result?.choices?.[0]?.message?.content ||
      data?.choices?.[0]?.message?.content ||
      ''

    if (!content.trim()) {
      throw Errors.providerError('Cloudflare Workers AI', 'Empty text response from model')
    }

    return {
      content: content.trim(),
      model,
    }
  },
}
