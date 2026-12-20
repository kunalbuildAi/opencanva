import { Errors } from '@z-image/shared'
import type { Context } from 'hono'
import { ensureCustomChannelsInitialized, getChannel, getLLMChannel } from '../channels'
import { parseTokens, runWithTokenRotation } from '../core/token-manager'
import { sendError } from '../middleware'
import type { OpenAIChatRequest, OpenAIChatResponse } from './types'

function parseChatBearerToken(authHeader?: string): {
  providerHint?: string
  token?: string
} {
  if (!authHeader) return {}
  if (!authHeader.startsWith('Bearer ')) return {}

  const raw = authHeader.slice('Bearer '.length).trim()
  if (!raw) return {}

  if (raw.startsWith('cf:')) {
    const token = raw.slice('cf:'.length).trim()
    return token ? { providerHint: 'cloudflare', token } : {}
  }
  if (raw.startsWith('cloudflare:')) {
    const token = raw.slice('cloudflare:'.length).trim()
    return token ? { providerHint: 'cloudflare', token } : {}
  }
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
  if (raw.startsWith('deepseek:')) {
    const token = raw.slice('deepseek:'.length).trim()
    return token ? { providerHint: 'deepseek', token } : {}
  }
  if (raw.startsWith('a4f:')) {
    const token = raw.slice('a4f:'.length).trim()
    return token ? { providerHint: 'a4f', token } : {}
  }
  if (raw.startsWith('openai-oauth:')) {
    const token = raw.slice('openai-oauth:'.length).trim()
    return token ? { providerHint: 'openai-oauth', token } : {}
  }
  if (raw.startsWith('chatgpt:')) {
    const token = raw.slice('chatgpt:'.length).trim()
    return token ? { providerHint: 'openai-oauth', token } : {}
  }

  return { token: raw }
}

function resolveChatModel(model: string): {
  channelId: string
  model: string
  forceAnonymous?: boolean
} {
  const trimmed = model.trim()
  if (!trimmed) return { channelId: 'huggingface', model: 'Qwen/Qwen2.5-72B-Instruct' }

  if (trimmed.startsWith('custom/')) {
    const rest = trimmed.slice('custom/'.length)
    const firstSlash = rest.indexOf('/')
    if (firstSlash > 0) {
      const channelId = rest.slice(0, firstSlash).trim()
      const m = rest.slice(firstSlash + 1).trim()
      if (channelId) return { channelId, model: m }
    }
  }

  if (trimmed.startsWith('cf/'))
    return { channelId: 'cloudflare', model: trimmed.slice('cf/'.length) }
  if (trimmed.startsWith('cloudflare/'))
    return { channelId: 'cloudflare', model: trimmed.slice('cloudflare/'.length) }
  if (trimmed.startsWith('@cf/'))
    return { channelId: 'cloudflare', model: trimmed }
  if (trimmed.startsWith('openai-oauth/'))
    return { channelId: 'openai-oauth', model: trimmed.slice('openai-oauth/'.length) }
  if (trimmed.startsWith('chatgpt/'))
    return { channelId: 'openai-oauth', model: trimmed.slice('chatgpt/'.length) }
  if (trimmed.startsWith('gitee/'))
    return { channelId: 'gitee', model: trimmed.slice('gitee/'.length) }
  if (trimmed.startsWith('ms/'))
    return { channelId: 'modelscope', model: trimmed.slice('ms/'.length) }
  if (trimmed.startsWith('hf/'))
    return { channelId: 'huggingface', model: trimmed.slice('hf/'.length) }
  if (trimmed.startsWith('deepseek/'))
    return { channelId: 'deepseek', model: trimmed.slice('deepseek/'.length) }
  if (trimmed.startsWith('a4f/')) return { channelId: 'a4f', model: trimmed.slice('a4f/'.length) }

  // Check known openai-oauth models without prefix
  if (['gpt-5.4-mini', 'gpt-4o-mini', 'gpt-4o', 'gpt-5.6-terra'].includes(trimmed)) {
    return { channelId: 'openai-oauth', model: trimmed }
  }

  // Check known cloudflare models without prefix
  if (trimmed.includes('llama') && trimmed.includes('8b')) {
    return { channelId: 'cloudflare', model: '@cf/meta/llama-3.1-8b-instruct' }
  }

  // Default: HuggingFace model
  return { channelId: 'huggingface', model: trimmed || 'Qwen/Qwen2.5-72B-Instruct' }
}

function getSystemPrompt(messages: OpenAIChatRequest['messages']): string {
  return messages
    .filter((m) => m.role === 'system')
    .map((m) => m.content)
    .join('\n')
    .trim()
}

function getUserPrompt(messages: OpenAIChatRequest['messages']): string | null {
  const parts = messages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .filter((s) => s && s.trim().length > 0)
  if (parts.length === 0) return null
  return parts.join('\n').trim()
}

function makeChatResponse(model: string, content: string): OpenAIChatResponse {
  const id = `chatcmpl-${Math.random().toString(36).slice(2)}`
  return {
    id,
    object: 'chat.completion',
    created: Math.floor(Date.now() / 1000),
    model,
    choices: [
      {
        index: 0,
        message: { role: 'assistant', content },
        finish_reason: 'stop',
      },
    ],
  }
}

export async function handleChatCompletion(c: Context) {
  ensureCustomChannelsInitialized(
    c.env as unknown as Record<string, string | undefined> | undefined
  )

  let body: OpenAIChatRequest
  try {
    body = (await c.req.json()) as OpenAIChatRequest
  } catch {
    return sendError(c, Errors.invalidParams('body', 'Invalid JSON body'))
  }

  if (!body?.model || typeof body.model !== 'string') {
    return sendError(c, Errors.invalidParams('model', 'model is required'))
  }

  if (!Array.isArray(body.messages) || body.messages.length === 0) {
    return sendError(c, Errors.invalidParams('messages', 'messages is required'))
  }

  const userPrompt = getUserPrompt(body.messages)
  if (!userPrompt) {
    return sendError(c, Errors.invalidParams('messages', 'At least one user message is required'))
  }

  const systemPrompt = getSystemPrompt(body.messages)
  const resolved = resolveChatModel(body.model)
  const auth = parseChatBearerToken(c.req.header('Authorization'))

  if (auth.providerHint && auth.providerHint !== resolved.channelId) {
    return sendError(
      c,
      Errors.invalidParams('Authorization', 'Token prefix does not match requested model provider')
    )
  }

  const channel = getChannel(resolved.channelId)
  const llm = getLLMChannel(resolved.channelId)
  if (!channel || !llm) {
    return sendError(
      c,
      Errors.invalidParams('model', `Unsupported model provider: ${resolved.channelId}`)
    )
  }

  const allowAnonymous =
    resolved.forceAnonymous === true ||
    channel.config.auth.type === 'none' ||
    channel.config.auth.optional === true

  const headerTokens = resolved.forceAnonymous ? [] : parseTokens(auth.token)
  const tokens = headerTokens.length ? headerTokens : channel.config.tokens || []
  if (!allowAnonymous && tokens.length === 0) {
    return sendError(c, Errors.authRequired(channel.name))
  }

  try {
    const result = await runWithTokenRotation(
      channel.id,
      tokens,
      (token) =>
        llm.complete(
          {
            prompt: userPrompt,
            systemPrompt,
            model: resolved.model || channel.config.llmModels?.[0]?.id,
            maxTokens: body.max_tokens,
            temperature: body.temperature,
          },
          token
        ),
      { allowAnonymous }
    )

    return c.json(makeChatResponse(result.model, result.content))
  } catch (err) {
    return sendError(c, err)
  }
}
