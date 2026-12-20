import type { ChannelConfig } from '../../core/types'

export const cloudflareConfig: ChannelConfig = {
  baseUrl: 'https://api.cloudflare.com/client/v4',
  auth: { type: 'bearer', optional: true },
  imageModels: [
    { id: '@cf/black-forest-labs/flux-1-schnell', name: 'FLUX.1 Schnell' },
    { id: '@cf/stabilityai/stable-diffusion-xl-base-1.0', name: 'SDXL Base 1.0' },
    { id: '@cf/bytedance/stable-diffusion-xl-lightning', name: 'SDXL Lightning' },
  ],
  llmModels: [
    { id: '@cf/meta/llama-3.1-8b-instruct', name: 'Llama 3.1 8B Instruct' },
    { id: '@cf/qwen/qwen1.5-14b-chat-awq', name: 'Qwen 1.5 14B Chat' },
  ],
}
