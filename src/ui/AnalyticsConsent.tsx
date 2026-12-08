import { useEffect, useState } from 'react'
import { setAnalyticsConsent } from '../services/analytics'
const CONSENT_KEY = 'moke-gardens-analytics-consent'
export default function AnalyticsConsent() {
  const [choice, setChoice] = useState<'accepted' | 'rejected' | null>(null)
  useEffect(() => {
    const saved = window.localStorage.getItem(CONSENT_KEY)
    if (saved === 'accepted' || saved === 'rejected') {
      setChoice(saved)
      setAnalyticsConsent(saved === 'accepted')
    }
  }, [])
  const choose = (accepted: boolean) => {
    const next = accepted ? 'accepted' : 'rejected'
    window.localStorage.setItem(CONSENT_KEY, next)
    setChoice(next)
    setAnalyticsConsent(accepted)
  }
  if (!import.meta.env.VITE_PLAUSIBLE_DOMAIN?.trim() || choice) return null
  return (
    <aside aria-label="Analytics preferences" style={{
      position: 'fixed', zIndex: 1000, left: 16, right: 16,
      bottom: 'max(16px, env(safe-area-inset-bottom))', display: 'flex',
      flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between',
      gap: 18, padding: '16px 18px', color: '#f5f2ec',
      background: 'rgba(16, 24, 32, 0.97)', border: '1px solid rgba(201, 158, 117, 0.45)',
      borderRadius: 12, boxShadow: '0 12px 36px rgba(0, 0, 0, 0.28)',
    }}>
      <div>
        <strong>Privacy preferences</strong>
        <p style={{ margin: '4px 0 0', color: '#c8cdd1', fontSize: 12, lineHeight: 1.5 }}>
          Allow privacy-friendly analytics to help us improve this showroom. You can continue without analytics.
        </p>
      </div>
      <div style={{ display: 'flex', flexShrink: 0, gap: 8, marginLeft: 'auto' }}>
        <button type="button" className="btn-secondary" onClick={() => choose(false)}>Reject</button>
        <button type="button" className="btn-primary" onClick={() => choose(true)}>Allow analytics</button>
      </div>
    </aside>
  )
}
