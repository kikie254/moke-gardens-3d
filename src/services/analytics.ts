export type AnalyticsEvent =
  | 'unit_viewed'
  | 'enquiry_started'
  | 'enquiry_submitted'
  | 'tour_started'
  | 'interior_visit_started'
  | 'interior_visit_stop_viewed'
  | 'whatsapp_clicked'
export type AnalyticsProps = Record<string, string | number | boolean>
export interface AnalyticsProvider {
  track(event: AnalyticsEvent, props?: AnalyticsProps): void
}
declare global {
  interface Window {
    plausible?: ((event: string, options?: { props?: AnalyticsProps }) => void) & { q?: Array<unknown[]> }
  }
}
class NoopAnalyticsProvider implements AnalyticsProvider {
  track(_event: AnalyticsEvent, _props?: AnalyticsProps): void {}
}
class PlausibleAnalyticsProvider implements AnalyticsProvider {
  constructor(domain: string, scriptUrl: string) {
    if (typeof window === 'undefined' || typeof document === 'undefined') return
    if (typeof window.plausible !== 'function') {
      const queue = ((...args: unknown[]) => {
        window.plausible!.q = window.plausible!.q || []
        window.plausible!.q.push(args)
      }) as NonNullable<Window['plausible']>
      queue.q = []
      window.plausible = queue
    }
    if (!document.querySelector('script[data-plausible-showroom]')) {
      const script = document.createElement('script')
      script.defer = true
      script.dataset.domain = domain
      script.dataset.plausibleShowroom = 'true'
      script.src = scriptUrl
      document.head.appendChild(script)
    }
  }
  track(event: AnalyticsEvent, props?: AnalyticsProps): void {
    if (typeof window !== 'undefined') window.plausible?.(event, props ? { props } : undefined)
  }
}
function createConsentedProvider(): AnalyticsProvider {
  const domain = import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim()
  if (!domain) return new NoopAnalyticsProvider()
  const scriptUrl = import.meta.env.VITE_PLAUSIBLE_SCRIPT_URL?.trim() || 'https://plausible.io/js/script.js'
  return new PlausibleAnalyticsProvider(domain, scriptUrl)
}
let activeProvider: AnalyticsProvider = new NoopAnalyticsProvider()
export function setAnalyticsConsent(consented: boolean): void {
  activeProvider = consented ? createConsentedProvider() : new NoopAnalyticsProvider()
  if (!consented && typeof document !== 'undefined') {
    document.querySelector('script[data-plausible-showroom]')?.remove()
    if (typeof window !== 'undefined') delete window.plausible
  }
}
export function setAnalyticsProvider(provider: AnalyticsProvider): void {
  activeProvider = provider
}
export function track(event: AnalyticsEvent, props?: AnalyticsProps): void {
  activeProvider.track(event, props)
}
