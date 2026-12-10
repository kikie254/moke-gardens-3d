export interface FinishPresetOption {
  id: FinishPreset
  label: string
  description: string
  floorTint: string
  tileTint: string
  wallTint: string
  woodTint: string
  swatches: [string, string, string]
}

export type FinishPreset = 'warm-oak' | 'natural-stone' | 'dark-walnut'

export const FINISH_PRESETS: FinishPresetOption[] = [
  {
    id: 'warm-oak',
    label: 'Warm oak',
    description: 'Light oak flooring, warm timber and soft ivory walls.',
    floorTint: '#e5c99d',
    tileTint: '#e4d8c6',
    wallTint: '#f2ede4',
    woodTint: '#8a5a36',
    swatches: ['#e5c99d', '#f2ede4', '#8a5a36'],
  },
  {
    id: 'natural-stone',
    label: 'Natural stone',
    description: 'Muted stone floors, pale plaster and natural timber.',
    floorTint: '#bdb4a5',
    tileTint: '#c8c0b3',
    wallTint: '#e8e3d9',
    woodTint: '#92785e',
    swatches: ['#bdb4a5', '#e8e3d9', '#92785e'],
  },
  {
    id: 'dark-walnut',
    label: 'Dark walnut',
    description: 'Deeper timber flooring, walnut joinery and warm neutral walls.',
    floorTint: '#8a684d',
    tileTint: '#a99b88',
    wallTint: '#ded5c8',
    woodTint: '#50392c',
    swatches: ['#8a684d', '#ded5c8', '#50392c'],
  },
]
