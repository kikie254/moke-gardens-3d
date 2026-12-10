import { Check, Palette, X } from 'lucide-react'
import { FINISH_PRESETS, type FinishPreset } from '../scene/finishPresets'

interface FinishStudioProps {
  activeFinish: FinishPreset
  onChange: (finish: FinishPreset) => void
  onClose: () => void
}

export default function FinishStudio({ activeFinish, onChange, onClose }: FinishStudioProps) {
  return (
    <aside id="finish-studio-panel" className="finish-studio" aria-label="Interior finish comparison">
      <div className="finish-studio-heading">
        <div>
          <span className="eyebrow"><Palette size={12} /> FINISH COMPARISON</span>
          <h2>Try another finish</h2>
        </div>
        <button type="button" className="icon-btn" onClick={onClose} aria-label="Close finish comparison">
          <X size={15} />
        </button>
      </div>
      <p>Switch the live interior materials. The selected finish updates the timber floors, tiled areas, plaster and wood joinery.</p>
      <div className="finish-options" role="group" aria-label="Available interior finish schemes">
        {FINISH_PRESETS.map((finish) => {
          const selected = activeFinish === finish.id
          return (
            <button
              key={finish.id}
              type="button"
              className={selected ? 'finish-option active' : 'finish-option'}
              onClick={() => onChange(finish.id)}
              aria-pressed={selected}
            >
              <span className="finish-swatches" aria-hidden="true">
                {finish.swatches.map((swatch) => <i key={swatch} style={{ background: swatch }} />)}
              </span>
              <span className="finish-option-copy">
                <strong>{finish.label}</strong>
                <small>{finish.description}</small>
              </span>
              {selected && <Check size={16} className="finish-selected-icon" />}
            </button>
          )
        })}
      </div>
      <small className="finish-note">Concept finish preview · Final materials and specifications require approval.</small>
    </aside>
  )
}
