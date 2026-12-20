import { createChannel } from '../../core/channel-factory'
import type { Channel } from '../../core/types'
import { openaiOauthConfig } from './config'
import { openaiOauthImage } from './image'
import { openaiOauthLLM } from './llm'

export const openaiOauthChannel: Channel = createChannel({
  id: 'openai-oauth',
  name: 'OpenAI OAuth (ChatGPT)',
  config: openaiOauthConfig,
  image: openaiOauthImage,
  llm: openaiOauthLLM,
})
