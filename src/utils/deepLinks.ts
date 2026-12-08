export interface DeepLinkState {
  unitId?: string
  view?: string
  time?: number
}

export function parseHashState(hash: string): DeepLinkState {
  const clean = hash.startsWith('#') ? hash.slice(1) : hash
  if (!clean) return {}
  const params = new URLSearchParams(clean)
  const unitId = params.get('unit')?.trim() || undefined
  const view = params.get('view')?.trim() || undefined
  const rawTime = params.get('time')
  let time: number | undefined
  if (rawTime !== null && rawTime.trim() !== '') {
    const num = Number(rawTime)
    if (Number.isFinite(num) && num >= 0 && num <= 23.5) {
      time = num
    }
  }
  return { unitId, view, time }
}

export function buildHashState({ unitId, view, time }: DeepLinkState): string {
  const params = new URLSearchParams()
  if (unitId) params.set('unit', unitId)
  if (view) params.set('view', view)
  if (typeof time === 'number' && Number.isFinite(time)) {
    params.set('time', time.toFixed(2).replace(/\.00$/, ''))
  }
  const str = params.toString()
  return str ? `#${str}` : ''
}
