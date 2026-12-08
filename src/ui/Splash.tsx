import { Building2, Compass, DoorOpen, Play, RotateCcw } from 'lucide-react'
import { ProjectConfig } from '../config/schema'

interface SplashProps {
  project: ProjectConfig
  onExploreEstate: () => void
  onViewBuildings: () => void
  onExploreInteriors: () => void
  onResetView: () => void
  onStartTour?: () => void
}

export default function Splash({
  project,
  onExploreEstate,
  onViewBuildings,
  onExploreInteriors,
  onResetView,
  onStartTour,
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
        <span className="eyebrow">{project.name.toUpperCase()}</span>
        <h1 id="splash-title">Explore the development in interactive 3D.</h1>
        <p className="splash-subtitle">
          {project.blocks.length} residential blocks · {availableCount} available residences ·
          walkable show apartments
        </p>

        <div className="splash-actions-grid">
          <button type="button" className="btn-primary" onClick={onExploreEstate}>
            <Compass size={16} />
            <span>Explore Estate</span>
          </button>
          <button type="button" className="btn-secondary" onClick={onViewBuildings}>
            <Building2 size={16} />
            <span>View Buildings</span>
          </button>
          <button type="button" className="btn-secondary" onClick={onExploreInteriors}>
            <DoorOpen size={16} />
            <span>Explore Interiors</span>
          </button>
          <button type="button" className="btn-secondary" onClick={onResetView}>
            <RotateCcw size={16} />
            <span>Reset View</span>
          </button>
        </div>

        {onStartTour && project.tour.length > 0 && (
          <button type="button" className="splash-tour-link" onClick={onStartTour}>
            <Play size={14} />
            <span>Take a guided tour ({project.tour.length} stops)</span>
          </button>
        )}
      </div>
    </div>
  )
}
