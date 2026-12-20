import { createChannel } from '../../core/channel-factory'
import type { Channel } from '../../core/types'
import { cloudflareConfig } from './config'
import { cloudflareImage } from './image'
import { cloudflareLLM } from './llm'

export const cloudflareChannel: Channel = createChannel({
  id: 'cloudflare',
  name: 'Cloudflare Workers AI',
  config: cloudflareConfig,
  image: cloudflareImage,
  llm: cloudflareLLM,
})

export * from './config'
export * from './image'
export * from './llm'
