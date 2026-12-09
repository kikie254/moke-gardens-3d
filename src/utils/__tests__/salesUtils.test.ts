import { describe, expect, it, vi } from 'vitest'
import { buildWhatsAppUrl } from '../../services/leads'
import { calculatePaymentPlan, formatCurrency } from '../paymentPlan'
import { buildHashState, parseHashState } from '../deepLinks'
import {
  AnalyticsEvent,
  AnalyticsProvider,
  setAnalyticsProvider,
  track,
} from '../../services/analytics'
import { MpesaStkProvider, normalizeKenyanPhoneNumber } from '../../services/payments'

describe('Phase 3 Sales Utilities & Services', () => {
  it('computes monthly instalments with and without interest', () => {
    const zeroInterest = calculatePaymentPlan({
      price: 12_000_000,
      depositPercent: 20,
      termMonths: 48,
      annualInterestPercent: 0,
    })
    expect(zeroInterest.depositAmount).toBe(2_400_000)
    expect(zeroInterest.loanAmount).toBe(9_600_000)
    expect(zeroInterest.monthlyInstalment).toBe(200_000)

    const amortized = calculatePaymentPlan({
      price: 10_000_000,
      depositPercent: 20,
      termMonths: 120,
      annualInterestPercent: 12,
    })
    expect(amortized.depositAmount).toBe(2_000_000)
    expect(amortized.loanAmount).toBe(8_000_000)
    expect(Math.round(amortized.monthlyInstalment)).toBe(114_777)
    expect(formatCurrency(114_777, 'KES', 'en-KE')).toContain('114,777')
  })

  it('round-trips deep link hash state', () => {
    const hash = buildHashState({
      unitId: 'unit-a2-101',
      view: 'courtyard',
      time: 17.25,
    })
    expect(hash).toBe('#unit=unit-a2-101&view=courtyard&time=17.25')
    expect(parseHashState(hash)).toEqual({
      unitId: 'unit-a2-101',
      view: 'courtyard',
      time: 17.25,
    })
    expect(parseHashState('#time=99')).toEqual({
      unitId: undefined,
      view: undefined,
      time: undefined,
    })
  })

  it('builds encoded WhatsApp URLs including unit label', () => {
    const url = buildWhatsAppUrl('+254 712 345 678', 'Moke Gardens', 'Jacaranda 101')
    expect(url).toContain('https://wa.me/254712345678?text=')
    expect(decodeURIComponent(url)).toContain('Jacaranda 101 at Moke Gardens')
  })

  it('tracks analytics events through pluggable provider', () => {
    const calls: Array<{ event: AnalyticsEvent; props?: Record<string, unknown> }> = []
    const mockProvider: AnalyticsProvider = {
      track(event, props) {
        calls.push({ event, props })
      },
    }
    setAnalyticsProvider(mockProvider)
    track('unit_viewed', { unitId: 'unit-a2-101' })
    expect(calls).toEqual([{ event: 'unit_viewed', props: { unitId: 'unit-a2-101' } }])
  })

  it('normalizes Kenyan mobile numbers and rejects invalid values', () => {
    expect(normalizeKenyanPhoneNumber('0712 345 678')).toBe('254712345678')
    expect(normalizeKenyanPhoneNumber('+254 712 345 678')).toBe('254712345678')
    expect(() => normalizeKenyanPhoneNumber('12345')).toThrow(/valid Kenyan mobile/)
  })

  it('returns unavailable when M-Pesa endpoint is unset and posts when configured', async () => {
    const unconfigured = new MpesaStkProvider('')
    const res1 = await unconfigured.initiateDeposit({
      projectId: 'moke-gardens',
      unitId: 'unit-a2-101',
      unitLabel: 'Jacaranda 101',
      currency: 'KES',
      phoneNumber: '254712345678',
      customerName: 'Jane Doe',
      customerEmail: 'jane@example.com',
    }, 'test-idempotency-key')
    expect(res1.ok).toBe(false)
    expect(res1.status).toBe('unavailable')

    const fetchSpy = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        status: 'pending',
        checkoutRequestId: 'ws_CO_123',
        customerMessage: 'Check your phone',
      }),
    })
    vi.stubGlobal('fetch', fetchSpy)
    const configured = new MpesaStkProvider('https://api.example.com/mpesa')
    const res2 = await configured.initiateDeposit({
      projectId: 'moke-gardens',
      unitId: 'unit-a2-101',
      unitLabel: 'Jacaranda 101',
      currency: 'KES',
      phoneNumber: '254712345678',
      customerName: 'Jane Doe',
      customerEmail: 'jane@example.com',
    }, 'test-idempotency-key')
    expect(res2.ok).toBe(true)
    expect(res2.checkoutRequestId).toBe('ws_CO_123')
    expect(fetchSpy.mock.calls[0][1].headers['Idempotency-Key']).toBe('test-idempotency-key')
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body)).not.toHaveProperty('amount')
    expect(JSON.parse(fetchSpy.mock.calls[0][1].body).phoneNumber).toBe('254712345678')
    vi.unstubAllGlobals()
  })
})
