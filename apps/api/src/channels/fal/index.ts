import { createChannel } from '../../core/channel-factory'
import type { Channel } from '../../core/types'
import { falConfig } from './config'
import { falImage } from './image'

export const falChannel: Channel = createChannel({
  id: 'fal',
  name: 'Fal.ai (OpenCanva Engine)',
  config: falConfig,
  image: falImage,
})

export * from './config'
export * from './image'
