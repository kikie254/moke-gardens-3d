import { Compass, Play } from 'lucide-react'
import { ProjectConfig } from '../config/schema'

interface SplashProps {
  project: ProjectConfig
  onStartTour: () => void
  onExploreFreely: () => void
}

export default function Splash({
  project,
  onStartTour,
  onExploreFreely,
}: SplashProps) {
  const availableCount = project.units.filter((u) => u.status === 'available').length

  return (
    <div className="splash-overlay" role="dialog" aria-modal="true" aria-labelledby="splash-title">
      <div className="splash-card">
        <img
          src={project.brand.logoUrl}
          alt={`${project.name} logo`}
          className="splash-logo"
        />
        <span className="eyebrow">{project.tagline}</span>
        <h1 id="splash-title">{project.name}</h1>
        <p className="splash-subtitle">
          {project.blocks.length} residential blocks · {availableCount} available units ·
          interactive 3D walkthrough
        </p>

        <div className="splash-actions">
          {project.tour.length > 0 && (
            <button type="button" className="btn-primary" onClick={onStartTour}>
              <Play size={16} />
              <span>Start tour</span>
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onExploreFreely}>
            <Compass size={16} />
            <span>Explore freely</span>
          </button>
        </div>
      </div>
    </div>
  )
}
