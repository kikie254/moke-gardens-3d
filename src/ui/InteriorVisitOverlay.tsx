import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react'

interface InteriorVisitStop {
  spot: string
  label: string
  zone: string
}

interface InteriorVisitOverlayProps {
  stops: InteriorVisitStop[]
  currentIndex: number
  onPrevious: () => void
  onNext: () => void
  onClose: () => void
}

export default function InteriorVisitOverlay({
  stops,
  currentIndex,
  onPrevious,
  onNext,
  onClose,
}: InteriorVisitOverlayProps) {
  const current = stops[currentIndex]
  if (!current) return null

  const isLastStop = currentIndex === stops.length - 1

  return (
    <section className="interior-visit" aria-label="Guided 3D building visit" aria-live="polite">
      <div className="interior-visit-top">
        <span className="interior-visit-kicker">Guided 3D visit · {currentIndex + 1} of {stops.length}</span>
        <button type="button" className="interior-visit-close" onClick={onClose} aria-label="Close guided visit">
          <X size={16} />
        </button>
      </div>
      <h2>{current.zone}</h2>
      <p>
        {stops.length === 2
          ? currentIndex === 0
            ? 'Start in the shared ground-floor lobby.'
            : 'Explore the first-floor concept layout. Its room arrangement is illustrative only.'
          : currentIndex === 0
            ? 'Begin at the entrance and move through the furnished show apartment.'
            : `Explore the ${current.label.toLowerCase()} area. Use the room controls or movement keys to look around.`}
      </p>
      <small className="interior-visit-disclaimer">
        Concept visuals only · Not an approved architectural plan
      </small>
      <div className="interior-visit-progress" role="progressbar" aria-valuemin={1} aria-valuemax={stops.length} aria-valuenow={currentIndex + 1}>
        <span style={{ width: `${((currentIndex + 1) / stops.length) * 100}%` }} />
      </div>
      <div className="interior-visit-actions">
        <button type="button" onClick={onPrevious} disabled={currentIndex === 0}>
          <ArrowLeft size={14} /> Previous
        </button>
        <button type="button" onClick={onNext}>
          {isLastStop ? <><Check size={14} /> Finish visit</> : <>Next room <ArrowRight size={14} /></>}
        </button>
      </div>
    </section>
  )
}
