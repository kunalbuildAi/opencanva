import type { ChannelConfig } from '../../core/types'

export const falConfig: ChannelConfig = {
  baseUrl: 'https://fal.run',
  auth: { type: 'bearer', optional: false },
  imageModels: [
    { id: 'opencanva-ai', name: 'OpenCanva AI Ultra (FLUX.1 Turbo)' },
    { id: 'pixza-ai', name: 'OpenCanva AI Ultra (FLUX.1 Turbo Legacy ID)' },
    { id: 'fal-ai/flux/schnell', name: 'FLUX.1 Schnell' },
    { id: 'fal-ai/flux/dev', name: 'FLUX.1 Dev' },
    { id: 'fal-ai/flux-realism', name: 'FLUX Realism' },
    { id: 'fal-ai/recraft-v3', name: 'Recraft V3' },
  ],
  llmModels: [],
}
