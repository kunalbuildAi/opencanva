import { Errors } from '@z-image/shared'
import type { LLMCapability, LLMRequest, LLMResult } from '../../core/types'
import { openaiOauthConfig } from './config'

interface OpenAIOAuthChatResponse {
  choices?: Array<{
    message?: {
      content?: string
    }
  }>
  error?: {
    message?: string
  }
}

export const openaiOauthLLM: LLMCapability = {
  async complete(request: LLMRequest, token?: string | null): Promise<LLMResult> {
    const model = request.model || 'gpt-4o-mini'

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token?.trim() || 'openai-oauth'}`,
    }

    let response: Response
    try {
      response = await fetch(`${openaiOauthConfig.baseUrl}/chat/completions`, {
        method: 'POST',
        headers,
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: request.systemPrompt },
            { role: 'user', content: request.prompt },
          ],
          max_tokens: request.maxTokens || 1000,
          temperature: request.temperature ?? 0.7,
        }),
      })
    } catch {
      throw Errors.providerError(
        'OpenAI OAuth',
        `Cannot connect to ChatGPT proxy at ${openaiOauthConfig.baseUrl}. Please run "npx openai-oauth" in your terminal to start the proxy.`
      )
    }

    const data = (await response.json().catch(() => ({}))) as OpenAIOAuthChatResponse
    if (!response.ok) {
      const errorMsg = data.error?.message || `HTTP ${response.status}`
      if (response.status === 401) throw Errors.authInvalid('OpenAI OAuth', errorMsg)
      if (response.status === 429) throw Errors.rateLimited('OpenAI OAuth')
      throw Errors.providerError('OpenAI OAuth', errorMsg)
    }

    const content = data.choices?.[0]?.message?.content?.trim()
    if (!content) {
      throw Errors.providerError('OpenAI OAuth', 'Empty response from ChatGPT proxy')
    }

    return { content, model }
  },
}
