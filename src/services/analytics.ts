export type AnalyticsEvent =
  | 'unit_viewed'
  | 'enquiry_started'
  | 'enquiry_submitted'
  | 'tour_started'
  | 'whatsapp_clicked'

export type AnalyticsProps = Record<string, string | number | boolean>

export interface AnalyticsProvider {
  track(event: AnalyticsEvent, props?: AnalyticsProps): void
}

declare global {
  interface Window {
    plausible?: (
      event: string,
      options?: { props?: AnalyticsProps },
    ) => void
  }
}

class NoopAnalyticsProvider implements AnalyticsProvider {
  track(_event: AnalyticsEvent, _props?: AnalyticsProps): void {
    // Intentionally a no-op when analytics is not configured.
  }
}

class PlausibleAnalyticsProvider implements AnalyticsProvider {
  constructor(domain: string, scriptUrl: string) {
    if (typeof document !== 'undefined' && !document.querySelector('script[data-plausible-showroom]')) {
      const script = document.createElement('script')
      script.defer = true
      script.dataset.domain = domain
      script.dataset.plausibleShowroom = 'true'
      script.src = scriptUrl
      document.head.appendChild(script)
    }
  }

  track(event: AnalyticsEvent, props?: AnalyticsProps): void {
    if (typeof window !== 'undefined' && typeof window.plausible === 'function') {
      window.plausible(event, props ? { props } : undefined)
    }
  }
}

function createDefaultProvider(): AnalyticsProvider {
  const domain = import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim()
  if (domain) {
    const scriptUrl =
      import.meta.env.VITE_PLAUSIBLE_SCRIPT_URL?.trim() ||
      'https://plausible.io/js/script.js'
    return new PlausibleAnalyticsProvider(domain, scriptUrl)
  }
  return new NoopAnalyticsProvider()
}

let activeProvider: AnalyticsProvider = createDefaultProvider()

export function setAnalyticsProvider(provider: AnalyticsProvider): void {
  activeProvider = provider
}

export function track(event: AnalyticsEvent, props?: AnalyticsProps): void {
  activeProvider.track(event, props)
}
