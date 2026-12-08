import { useEffect } from 'react'
import { ChevronLeft, ChevronRight, Pause, Play, X } from 'lucide-react'
import { TourStop } from '../config/schema'

interface TourOverlayProps {
  stops: TourStop[]
  currentIndex: number
  paused: boolean
  onTogglePause: () => void
  onPrev: () => void
  onNext: () => void
  onExit: () => void
}

export default function TourOverlay({
  stops,
  currentIndex,
  paused,
  onTogglePause,
  onPrev,
  onNext,
  onExit,
}: TourOverlayProps) {
  const stop = stops[currentIndex]

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') onPrev()
      else if (e.key === 'ArrowRight') onNext()
      else if (e.key === 'Escape') onExit()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [onPrev, onNext, onExit])

  if (!stop) return null

  return (
    <div className="tour-overlay" role="region" aria-label="Guided tour" aria-live="polite">
      <div className="tour-meta">
        <span className="tour-step">
          Stop {currentIndex + 1} of {stops.length}
        </span>
        <h3>{stop.title}</h3>
        <p>{stop.caption}</p>
      </div>

      <div className="tour-controls">
        <button
          type="button"
          className="icon-btn"
          onClick={onPrev}
          aria-label="Previous tour stop"
        >
          <ChevronLeft size={16} />
        </button>

        <button
          type="button"
          className="tour-play-btn"
          onClick={onTogglePause}
          aria-label={paused ? 'Resume tour' : 'Pause tour'}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
          <span>{paused ? 'Resume' : 'Pause'}</span>
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onNext}
          aria-label="Next tour stop"
        >
          <ChevronRight size={16} />
        </button>

        <button
          type="button"
          className="icon-btn"
          onClick={onExit}
          aria-label="Exit guided tour"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  )
}
