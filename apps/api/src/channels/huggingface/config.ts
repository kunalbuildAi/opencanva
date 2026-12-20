import type { ChannelConfig } from '../../core/types'

export const huggingfaceConfig: ChannelConfig = {
  baseUrl: 'https://router.huggingface.co/hf-inference',
  auth: { type: 'bearer', optional: true },
  endpoints: {
    llm: '/models',
  },
}
