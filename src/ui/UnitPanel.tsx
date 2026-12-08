import { useMemo, useState } from 'react'
import {
  BedDouble,
  Bath,
  Calculator,
  Check,
  Link2,
  Maximize2,
  MessageCircle,
  Send,
  Smartphone,
  Sparkles,
  X,
} from 'lucide-react'
import { BlockConfig, UnitConfig, UnitStatus } from '../config/schema'
import { track } from '../services/analytics'
import { buildWhatsAppUrl } from '../services/leads'
import { calculatePaymentPlan, formatCurrency } from '../utils/paymentPlan'

interface UnitPanelProps {
  projectId: string
  projectName: string
  currency: string
  locale: string
  whatsapp: string
  blocks: BlockConfig[]
  units: UnitConfig[]
  selectedUnitId: string | null
  showStatusOverlay: boolean
  onToggleStatusOverlay: () => void
  onSelectUnit: (unit: UnitConfig | null) => void
  onOpenEnquiry: (unit: UnitConfig, mode: 'enquiry' | 'reserve') => void
  onCopyLink: () => Promise<boolean>
  onClose?: () => void
}

const STATUS_LABEL: Record<UnitStatus, string> = {
  available: 'Available',
  reserved: 'Reserved',
  sold: 'Sold',
}

export default function UnitPanel({
  projectId,
  projectName,
  currency,
  locale,
  whatsapp,
  blocks,
  units,
  selectedUnitId,
  showStatusOverlay,
  onToggleStatusOverlay,
  onSelectUnit,
  onOpenEnquiry,
  onCopyLink,
  onClose,
}: UnitPanelProps) {
  const [typeFilter, setTypeFilter] = useState<string>('all')
  const [statusFilter, setStatusFilter] = useState<'all' | UnitStatus>('all')
  const maxUnitPrice = useMemo(
    () => Math.max(...units.map((u) => u.price), 10_000_000),
    [units],
  )
  const [maxPrice, setMaxPrice] = useState<number>(maxUnitPrice)
  const [showCalc, setShowCalc] = useState(false)
  const [depositPct, setDepositPct] = useState(20)
  const [termMonths, setTermMonths] = useState(120)
  const [interestRate, setInterestRate] = useState(12.5)
  const [copied, setCopied] = useState(false)

  const unitTypes = useMemo(
    () => Array.from(new Set(units.map((u) => u.type))),
    [units],
  )

  const blockMap = useMemo(
    () => new Map(blocks.map((b) => [b.id, b])),
    [blocks],
  )

  const filteredUnits = useMemo(() => {
    return units.filter((u) => {
      if (typeFilter !== 'all' && u.type !== typeFilter) return false
      if (statusFilter !== 'all' && u.status !== statusFilter) return false
      if (u.price > maxPrice) return false
      return true
    })
  }, [units, typeFilter, statusFilter, maxPrice])

  const selectedUnit = useMemo(
    () => units.find((u) => u.id === selectedUnitId) ?? null,
    [units, selectedUnitId],
  )

  const plan = useMemo(() => {
    if (!selectedUnit) return null
    return calculatePaymentPlan({
      price: selectedUnit.price,
      depositPercent: depositPct,
      termMonths,
      annualInterestPercent: interestRate,
    })
  }, [selectedUnit, depositPct, termMonths, interestRate])

  const handleCopy = async () => {
    const ok = await onCopyLink()
    if (ok) {
      setCopied(true)
      window.setTimeout(() => setCopied(false), 1800)
    }
  }

  return (
    <aside className="unit-panel" aria-label="Unit explorer">
      <div className="sheet-handle" aria-hidden="true" />
      <div className="panel-head">
        <div>
          <span className="eyebrow">Residences</span>
          <h2>Unit explorer</h2>
        </div>
        <div className="panel-head-actions">
          <button
            type="button"
            className={`icon-pill ${showStatusOverlay ? 'active' : ''}`}
            onClick={onToggleStatusOverlay}
            aria-pressed={showStatusOverlay}
            title="Toggle 3D availability colouring"
          >
            <Sparkles size={14} />
            <span>Status</span>
          </button>
          {onClose && (
            <button
              type="button"
              className="icon-btn"
              onClick={onClose}
              aria-label="Close unit explorer"
            >
              <X size={16} />
            </button>
          )}
        </div>
      </div>

      <div className="unit-filters">
        <div className="filter-row">
          <label htmlFor="unit-type-filter">Type</label>
          <select
            id="unit-type-filter"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
          >
            <option value="all">All types</option>
            {unitTypes.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
        </div>

        <div className="filter-row">
          <label htmlFor="unit-status-filter">Status</label>
          <select
            id="unit-status-filter"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | UnitStatus)
            }
          >
            <option value="all">All statuses</option>
            <option value="available">Available</option>
            <option value="reserved">Reserved</option>
            <option value="sold">Sold</option>
          </select>
        </div>

        <div className="price-filter">
          <div className="sens-row">
            <label htmlFor="unit-price-filter">Max price</label>
            <span>{formatCurrency(maxPrice, currency, locale)}</span>
          </div>
          <input
            id="unit-price-filter"
            type="range"
            min={Math.min(...units.map((u) => u.price), 1_000_000)}
            max={maxUnitPrice}
            step={250_000}
            value={maxPrice}
            onChange={(e) => setMaxPrice(Number(e.target.value))}
          />
        </div>
      </div>

      {selectedUnit && (
        <div className="unit-detail-card">
          <div className="unit-detail-top">
            <div>
              <span className={`status-badge status-${selectedUnit.status}`}>
                {STATUS_LABEL[selectedUnit.status]}
              </span>
              <h3>{selectedUnit.label}</h3>
              <p className="unit-block-meta">
                {blockMap.get(selectedUnit.blockId)?.name ?? selectedUnit.blockId} · Floor{' '}
                {selectedUnit.floor} · {selectedUnit.type}
              </p>
            </div>
            <button
              type="button"
              className="icon-btn"
              onClick={() => onSelectUnit(null)}
              aria-label="Clear selected unit"
            >
              <X size={15} />
            </button>
          </div>

          <img
            src={selectedUnit.floorPlanUrl}
            alt={`${selectedUnit.label} floor plan`}
            className="unit-floorplan"
          />

          <div className="unit-specs-grid">
            <div>
              <BedDouble size={14} />
              <span>{selectedUnit.bedrooms} Bed</span>
            </div>
            <div>
              <Bath size={14} />
              <span>{selectedUnit.bathrooms} Bath</span>
            </div>
            <div>
              <Maximize2 size={14} />
              <span>{selectedUnit.areaSqm} sqm</span>
            </div>
          </div>

          <div className="unit-price-row">
            <strong>
              {formatCurrency(selectedUnit.price, currency, locale)}
            </strong>
            <button
              type="button"
              className="copy-link-btn"
              onClick={() => void handleCopy()}
            >
              {copied ? <Check size={13} /> : <Link2 size={13} />}
              <span>{copied ? 'Copied' : 'Copy link'}</span>
            </button>
          </div>

          <div className="unit-cta-grid">
            <button
              type="button"
              className="btn-primary"
              onClick={() => {
                track('enquiry_started', {
                  projectId,
                  unitId: selectedUnit.id,
                  unitLabel: selectedUnit.label,
                })
                onOpenEnquiry(selectedUnit, 'enquiry')
              }}
            >
              <Send size={14} />
              <span>Enquire</span>
            </button>

            <a
              className="btn-whatsapp"
              href={buildWhatsAppUrl(whatsapp, projectName, selectedUnit.label)}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() =>
                track('whatsapp_clicked', {
                  projectId,
                  unitId: selectedUnit.id,
                  unitLabel: selectedUnit.label,
                })
              }
            >
              <MessageCircle size={14} />
              <span>WhatsApp</span>
            </a>

            {selectedUnit.status === 'available' && (
              <button
                type="button"
                className="btn-secondary full-span"
                onClick={() => onOpenEnquiry(selectedUnit, 'reserve')}
              >
                <Smartphone size={14} />
                <span>Reserve deposit (M-Pesa)</span>
              </button>
            )}
          </div>

          <button
            type="button"
            className="calc-toggle-btn"
            onClick={() => setShowCalc((v) => !v)}
            aria-expanded={showCalc}
          >
            <Calculator size={14} />
            <span>{showCalc ? 'Hide payment plan' : 'Payment-plan calculator'}</span>
          </button>

          {showCalc && plan && (
            <div className="payment-calc">
              <div className="calc-row">
                <label htmlFor="calc-deposit">Deposit ({depositPct}%)</label>
                <input
                  id="calc-deposit"
                  type="range"
                  min={10}
                  max={80}
                  step={5}
                  value={depositPct}
                  onChange={(e) => setDepositPct(Number(e.target.value))}
                />
              </div>
              <div className="calc-row">
                <label htmlFor="calc-term">Term ({termMonths} months)</label>
                <input
                  id="calc-term"
                  type="range"
                  min={12}
                  max={240}
                  step={12}
                  value={termMonths}
                  onChange={(e) => setTermMonths(Number(e.target.value))}
                />
              </div>
              <div className="calc-row">
                <label htmlFor="calc-rate">Annual interest (%)</label>
                <input
                  id="calc-rate"
                  type="number"
                  min={0}
                  max={30}
                  step={0.5}
                  value={interestRate}
                  onChange={(e) => setInterestRate(Math.max(0, Number(e.target.value)))}
                />
              </div>
              <div className="calc-summary">
                <div>
                  <span>Deposit due</span>
                  <strong>{formatCurrency(plan.depositAmount, currency, locale)}</strong>
                </div>
                <div>
                  <span>Monthly instalment</span>
                  <strong>
                    {formatCurrency(plan.monthlyInstalment, currency, locale)}/mo
                  </strong>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      <div className="unit-list" role="list">
        {filteredUnits.length === 0 ? (
          <p className="empty-units">No units match the selected filters.</p>
        ) : (
          filteredUnits.map((unit) => {
            const active = unit.id === selectedUnitId
            const blockName = blockMap.get(unit.blockId)?.name ?? unit.blockId
            return (
              <button
                key={unit.id}
                type="button"
                role="listitem"
                className={`unit-row ${active ? 'active' : ''}`}
                onClick={() => onSelectUnit(unit)}
              >
                <div className="unit-row-main">
                  <strong>{unit.label}</strong>
                  <span>
                    {blockName} · {unit.type} · {unit.areaSqm} sqm
                  </span>
                </div>
                <div className="unit-row-right">
                  <b>{formatCurrency(unit.price, currency, locale)}</b>
                  <span className={`status-dot status-${unit.status}`}>
                    {STATUS_LABEL[unit.status]}
                  </span>
                </div>
              </button>
            )
          })
        )}
      </div>
    </aside>
  )
}
