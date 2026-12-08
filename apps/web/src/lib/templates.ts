import type { Node } from '@xyflow/react'

export interface WorkflowTemplate {
  id: string
  title: string
  description: string
  category: 'Commercial' | 'Concept Art' | 'Cinematic'
  badge: string
  icon: string
  nodes: Node[]
}

export const WORKFLOW_TEMPLATES: WorkflowTemplate[] = [
  {
    id: 'product-photography',
    title: 'Product Photography Studio',
    description: 'Synthesizes studio lighting and product composition, renders high-res FLUX output, and upscales clarity.',
    category: 'Commercial',
    badge: 'Popular',
    icon: 'Package',
    nodes: [
      {
        id: 'tpl-prompt-1',
        type: 'promptEnhancer',
        position: { x: 50, y: 100 },
        data: {
          initialPrompt: 'Minimalist luxury ceramic coffee cup with steam rising on warm polished cedar wood surface',
          enhancedPrompt: 'Minimalist luxury matte ceramic coffee cup with delicate rising steam, warm morning sunlight, polished cedar wood tabletop, soft studio rim lighting, 35mm macro photograph, photorealistic depth of field, 8k resolution',
        },
      },
      {
        id: 'tpl-config-1',
        type: 'configNode',
        position: { x: 480, y: 100 },
        data: {
          prompt: 'Minimalist luxury matte ceramic coffee cup with delicate rising steam, warm morning sunlight, polished cedar wood tabletop, soft studio rim lighting, 35mm macro photograph, photorealistic depth of field, 8k resolution',
          model: 'flux-1-schnell',
          aspectRatio: '1:1',
          width: 1024,
          height: 1024,
          provider: 'huggingface',
        },
      },
      {
        id: 'tpl-upscale-1',
        type: 'upscalerNode',
        position: { x: 920, y: 100 },
        data: {
          scale: 2,
        },
      },
    ],
  },
  {
    id: 'character-concept',
    title: 'Character Design & Motion',
    description: 'From character prompt synthesis to cinematic FLUX portrait and animated motion video sequence.',
    category: 'Concept Art',
    badge: 'Multi-Modal',
    icon: 'User',
    nodes: [
      {
        id: 'tpl-prompt-2',
        type: 'promptEnhancer',
        position: { x: 50, y: 120 },
        data: {
          initialPrompt: 'Futuristic cyberpunk nomad warrior standing in heavy rain with glowing neon visor',
          enhancedPrompt: 'Cinematic wide portrait of a futuristic cyberpunk nomad warrior standing in heavy monsoon rain, neon magenta visor reflections, weathered tactical leather jacket, moody volumetric street lighting, 8k',
        },
      },
      {
        id: 'tpl-config-2',
        type: 'configNode',
        position: { x: 480, y: 120 },
        data: {
          prompt: 'Cinematic wide portrait of a futuristic cyberpunk nomad warrior standing in heavy monsoon rain, neon magenta visor reflections, weathered tactical leather jacket, moody volumetric street lighting, 8k',
          model: 'flux-1-schnell',
          aspectRatio: '16:9',
          width: 1280,
          height: 720,
          provider: 'huggingface',
        },
      },
      {
        id: 'tpl-video-2',
        type: 'videoNode',
        position: { x: 920, y: 120 },
        data: {
          prompt: 'Slow cinematic camera pan around the character with raindrops dripping and neon lights flickering in atmospheric fog',
          duration: 5,
          aspectRatio: '16:9',
        },
      },
    ],
  },
  {
    id: 'cinematic-landscape',
    title: 'Drone Landscape & Video',
    description: 'Generates dramatic cinematic terrain with aerial perspective and continuous motion simulation.',
    category: 'Cinematic',
    badge: 'Video',
    icon: 'Film',
    nodes: [
      {
        id: 'tpl-prompt-3',
        type: 'promptEnhancer',
        position: { x: 80, y: 100 },
        data: {
          initialPrompt: 'Aerial shot of emerald green alpine lake surrounded by misty jagged mountain peaks at dawn',
          enhancedPrompt: 'Breathtaking 8k aerial drone footage skimming over a crystal-clear emerald alpine lake, dramatic jagged granite peaks veiled in morning mist, golden sun rays piercing through clouds, hyper-detailed nature photography',
        },
      },
      {
        id: 'tpl-video-3',
        type: 'videoNode',
        position: { x: 520, y: 100 },
        data: {
          prompt: 'Smooth high-speed drone flight sweeping across the emerald water toward the towering sunlit peaks',
          duration: 5,
          aspectRatio: '16:9',
        },
      },
    ],
  },
]
