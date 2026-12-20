import type { ChannelConfig } from '../../core/types'

export const OPENAI_OAUTH_DEFAULT_URL =
  (typeof process !== 'undefined' && process.env?.OPENAI_OAUTH_BASE_URL) ||
  'http://127.0.0.1:10531/v1'

export const openaiOauthConfig: ChannelConfig = {
  baseUrl: OPENAI_OAUTH_DEFAULT_URL,
  auth: { type: 'bearer', optional: true },
  endpoints: {
    image: '/images/generations',
    llm: '/chat/completions',
  },
  llmModels: [
    { id: 'gpt-5.4-mini', name: 'GPT-5.4 Mini' },
    { id: 'gpt-4o-mini', name: 'GPT-4o Mini' },
    { id: 'gpt-4o', name: 'GPT-4o' },
    { id: 'gpt-5.6-terra', name: 'GPT-5.6 Terra' },
  ],
  imageModels: [
    { id: 'gpt-image-2', name: 'GPT Image 2 (ChatGPT OAuth)' },
    { id: 'dall-e-3', name: 'DALL-E 3 (ChatGPT OAuth)' },
  ],
}
