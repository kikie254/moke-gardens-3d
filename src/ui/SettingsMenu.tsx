import { Sliders, X } from 'lucide-react'
import { QualityPreference, QualityTier } from '../scene/quality'

interface SettingsMenuProps {
  qualityPref: QualityPreference
  activeTier: QualityTier
  prefersReducedMotion: boolean
  onChangeQuality: (pref: QualityPreference) => void
  onToggleReducedMotion: () => void
  onClose: () => void
}

const QUALITY_OPTIONS: Array<{ value: QualityPreference; label: string }> = [
  { value: 'auto', label: 'Auto' },
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
]

export default function SettingsMenu({
  qualityPref,
  activeTier,
  prefersReducedMotion,
  onChangeQuality,
  onToggleReducedMotion,
  onClose,
}: SettingsMenuProps) {
  return (
    <div className="settings-popover" role="dialog" aria-label="Graphics and accessibility settings">
      <div className="panel-head">
        <div className="settings-title-row">
          <Sliders size={15} />
          <h3>Graphics &amp; motion</h3>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={onClose}
          aria-label="Close settings"
        >
          <X size={15} />
        </button>
      </div>

      <div className="settings-group">
        <span className="settings-label">
          Render quality {qualityPref === 'auto' ? `(Auto: ${activeTier})` : ''}
        </span>
        <div className="quality-pills" role="radiogroup" aria-label="Render quality">
          {QUALITY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              role="radio"
              aria-checked={qualityPref === opt.value}
              className={qualityPref === opt.value ? 'active' : ''}
              onClick={() => onChangeQuality(opt.value)}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      <label className="settings-toggle">
        <span>
          <strong>Reduce motion</strong>
          <small>Disables camera flythrough animations and bloom</small>
        </span>
        <input
          type="checkbox"
          checked={prefersReducedMotion}
          onChange={onToggleReducedMotion}
        />
      </label>
    </div>
  )
}
