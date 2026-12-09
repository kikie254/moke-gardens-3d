import React, { useEffect, useRef, useState } from 'react'
import { CheckCircle2, MessageCircle, Send, Smartphone, X } from 'lucide-react'
import { UnitConfig } from '../config/schema'
import { track } from '../services/analytics'
import { buildWhatsAppUrl, submitLead } from '../services/leads'
import { defaultPaymentProvider } from '../services/payments'

interface LeadFormProps {
  projectId: string
  projectName: string
  currency: string
  locale: string
  contactEmail: string
  whatsapp: string
  unit: UnitConfig | null
  initialMode?: 'enquiry' | 'reserve'
  onClose: () => void
}

export default function LeadForm({
  projectId,
  projectName,
  currency,
  whatsapp,
  unit,
  initialMode = 'enquiry',
  onClose,
}: LeadFormProps) {
  const [mode, setMode] = useState<'enquiry' | 'reserve'>(initialMode)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState(
    unit
      ? `I would like to schedule a viewing and receive the payment schedule for ${unit.label}.`
      : `I would like more information about ${projectName}.`,
  )
  const [submitting, setSubmitting] = useState(false)
  const [website, setWebsite] = useState('')
  const [paymentStarted, setPaymentStarted] = useState(false)
  const submitLock = useRef(false)
  const idempotencyKey = useRef<string | null>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [statusMessage, setStatusMessage] = useState<string | null>(null)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  useEffect(() => {
    const previousFocus = document.activeElement as HTMLElement | null
    const dialog = dialogRef.current
    const getFocusable = () => Array.from(dialog?.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
    ) ?? []).filter((element) => element.getAttribute('aria-hidden') !== 'true')
    getFocusable()[0]?.focus()
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') { event.preventDefault(); closeRef.current(); return }
      if (event.key !== 'Tab') return
      const focusable = getFocusable()
      if (!focusable.length) { event.preventDefault(); return }
      const first = focusable[0], last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => { document.removeEventListener('keydown', onKeyDown); previousFocus?.focus() }
  }, [])
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (submitLock.current || paymentStarted) return
    submitLock.current = true
    setSubmitting(true)
    setErrorMessage(null)
    setStatusMessage(null)
    try {
      if (mode === 'reserve' && unit) {
        if (unit.status !== 'available') throw new Error('This unit is no longer available for reservation.')
        idempotencyKey.current ??= crypto.randomUUID()
        const result = await defaultPaymentProvider.initiateDeposit({
          projectId, unitId: unit.id, unitLabel: unit.label, currency,
          phoneNumber: phone, customerName: name, customerEmail: email,
        }, idempotencyKey.current)
        if (result.ok && result.checkoutRequestId) {
          setPaymentStarted(true)
          setStatusMessage(result.customerMessage)
          if (defaultPaymentProvider.checkStatus) {
            for (let attempt = 0; attempt < 8; attempt++) {
              await new Promise((resolve) => window.setTimeout(resolve, 2500))
              const status = await defaultPaymentProvider.checkStatus(result.checkoutRequestId)
              setStatusMessage(status.customerMessage)
              if (status.status === 'paid') break
              if (status.status === 'failed' || status.status === 'cancelled') { setPaymentStarted(false); idempotencyKey.current = null; break }
              if (status.status === 'error' || status.status === 'unavailable') break
            }
          }
        } else setErrorMessage(result.customerMessage)
      } else {
        const res = await submitLead({ projectId, projectName, unitId: unit?.id, unitLabel: unit?.label, name, phone, email, message, website })
        if (res.ok) {
          track('enquiry_submitted', { projectId, unitId: unit?.id ?? 'general', channel: res.channel })
          setStatusMessage(res.message)
        } else setErrorMessage(res.message)
      }
    } catch (err) {
      setErrorMessage(err instanceof Error ? err.message : 'Unable to submit request.')
    } finally {
      setSubmitting(false)
      submitLock.current = false
    }
  }
  return (
    <div
      ref={dialogRef}
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="lead-modal-title"
    >
      <div className="modal-card">
        <div className="modal-header">
          <div>
            <span className="eyebrow">{projectName}</span>
            <h2 id="lead-modal-title">
              {mode === 'reserve' && unit
                ? `Reserve ${unit.label}`
                : unit
                  ? `Enquire about ${unit.label}`
                  : 'Request sales brochure'}
            </h2>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close form"
          >
            <X size={18} />
          </button>
        </div>

        {unit && unit.status === 'available' && (
          <div className="modal-tabs" role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'enquiry'}
              className={mode === 'enquiry' ? 'active' : ''}
              onClick={() => {
                setMode('enquiry')
                setErrorMessage(null)
                setStatusMessage(null)
              }}
            >
              <Send size={14} />
              <span>Sales enquiry</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'reserve'}
              className={mode === 'reserve' ? 'active' : ''}
              onClick={() => {
                setMode('reserve')
                setErrorMessage(null)
                setStatusMessage(null)
              }}
            >
              <Smartphone size={14} />
              <span>M-Pesa deposit</span>
            </button>
          </div>
        )}

        {mode === 'reserve' && unit && (
          <p className="reserve-note">
            An M-Pesa prompt will be sent for <strong>{unit.label}</strong>.
            The reservation is confirmed only after the payment service verifies payment.
          </p>
        )}

        <form className="lead-form" onSubmit={(e) => void handleSubmit(e)}>
          <div className="honeypot" aria-hidden="true">
            <label>
              Leave this field empty
              <input type="text" name="website" tabIndex={-1} autoComplete="off" value={website} onChange={(e) => setWebsite(e.target.value)} />
            </label>
          </div>
          <label>
            <span>Full name</span>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Jane Wanjiku"
            />
          </label>

          <label>
            <span>{mode === 'reserve' ? 'M-Pesa phone number' : 'Phone number'}</span>
            <input
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+254 712 345 678"
            />
          </label>

          <label>
            <span>Email address</span>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="jane@example.com"
            />
          </label>

          {mode === 'enquiry' && (
            <label>
              <span>Message</span>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
              />
            </label>
          )}

          {statusMessage && (
            <div className="form-feedback success" role="status">
              <CheckCircle2 size={16} />
              <span>{statusMessage}</span>
            </div>
          )}

          {errorMessage && (
            <div className="form-feedback error" role="alert">
              <span>{errorMessage}</span>
            </div>
          )}

          <div className="modal-actions">
            <a
              className="btn-whatsapp"
              href={buildWhatsAppUrl(whatsapp, projectName, unit?.label)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                track('whatsapp_clicked', {
                  projectId,
                  unitId: unit?.id ?? 'general',
                })
              }
            >
              <MessageCircle size={15} />
              <span>Chat on WhatsApp</span>
            </a>

            <button
              type="submit"
              className="btn-primary"
              disabled={submitting || paymentStarted}
            >
              {mode === 'reserve' ? <Smartphone size={15} /> : <Send size={15} />}
              <span>
                {submitting
                  ? 'Sending…'
                  : paymentStarted
                    ? 'Payment request sent'
                    : mode === 'reserve'
                      ? 'Send STK prompt'
                      : 'Submit enquiry'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
