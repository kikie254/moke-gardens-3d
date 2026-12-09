import { ArrowUpRight, Building2, DoorOpen, Home, Play } from 'lucide-react'

interface ExperienceDockProps {
  buildingCount: number
  unitCount: number
  tourCount: number
  hasWalkableInterior: boolean
  onExploreBuildings: () => void
  onExploreHomes: () => void
  onWalkInside: () => void
  onStartTour: () => void
}

export default function ExperienceDock({
  buildingCount,
  unitCount,
  tourCount,
  hasWalkableInterior,
  onExploreBuildings,
  onExploreHomes,
  onWalkInside,
  onStartTour,
}: ExperienceDockProps) {
  return (
    <aside className="experience-dock" aria-label="Explore the property">
      <div className="experience-dock-heading">
        <span className="experience-kicker">THE PROPERTY EXPERIENCE</span>
        <span className="experience-live">
          <i /> INTERACTIVE 3D
        </span>
      </div>
      <h2>Explore beyond the floor plan.</h2>
      <p>Move from the full development into the spaces and homes that make it yours.</p>

      <div className="experience-stats" aria-label="Development overview">
        <span>
          <strong>{buildingCount}</strong> buildings
        </span>
        <span>
          <strong>{unitCount}</strong> featured homes
        </span>
        <span>
          <strong>{tourCount}</strong> tour stops
        </span>
      </div>

      <div className="experience-actions">
        <button type="button" onClick={onExploreBuildings}>
          <Building2 size={16} />
          <span>Masterplan</span>
          <ArrowUpRight size={13} className="experience-arrow" />
        </button>
        <button type="button" onClick={onWalkInside} disabled={!hasWalkableInterior}>
          <DoorOpen size={16} />
          <span>Start 3D visit</span>
          <ArrowUpRight size={13} className="experience-arrow" />
        </button>
        <button type="button" onClick={onExploreHomes}>
          <Home size={16} />
          <span>Find a home</span>
          <ArrowUpRight size={13} className="experience-arrow" />
        </button>
      </div>

      {tourCount > 0 && (
        <button type="button" className="experience-tour" onClick={onStartTour}>
          <span className="experience-tour-icon">
            <Play size={13} fill="currentColor" />
          </span>
          Start the guided tour
          <span className="experience-tour-detail">A curated look around the development</span>
          <ArrowUpRight size={14} className="experience-tour-arrow" />
        </button>
      )}
    </aside>
  )
}
