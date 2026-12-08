import {
  Eye,
  Footprints,
  Home,
  Orbit,
  Play,
  Settings,
  SlidersHorizontal,
  User,
  X,
} from 'lucide-react'
import { NavMode } from '../scene/CameraController'

interface TopBarProps {
  projectName: string
  tagline: string
  logoUrl: string
  shortMark: string
  navMode: NavMode
  tourCount: number
  tourActive: boolean
  unitCount: number
  unitsOpen: boolean
  panelOpen: boolean
  settingsOpen: boolean
  onSelectMode: (mode: NavMode) => void
  onToggleTour: () => void
  onToggleUnits: () => void
  onTogglePanel: () => void
  onToggleSettings: () => void
}

export default function TopBar({
  projectName,
  tagline,
  logoUrl,
  shortMark,
  navMode,
  tourCount,
  tourActive,
  unitCount,
  unitsOpen,
  panelOpen,
  settingsOpen,
  onSelectMode,
  onToggleTour,
  onToggleUnits,
  onTogglePanel,
  onToggleSettings,
}: TopBarProps) {
  return (
    <header className="topbar">
      <div className="brand">
        {logoUrl ? (
          <img src={logoUrl} alt="" className="brand-logo" />
        ) : (
          <b>{shortMark}</b>
        )}
        <div>
          <strong>{projectName}</strong>
          <span>{tagline}</span>
        </div>
      </div>

      <div className="topbar-actions">
        <div className="mode-switch" role="group" aria-label="Camera mode">
          <button
            type="button"
            className={navMode === 'aerial' ? 'active' : ''}
            onClick={() => onSelectMode('aerial')}
          >
            <Orbit size={15} />
            <span>Aerial</span>
          </button>
          <button
            type="button"
            className={navMode === 'first-person' ? 'active' : ''}
            onClick={() => onSelectMode('first-person')}
          >
            <Footprints size={15} />
            <span>First-person</span>
          </button>
          <button
            type="button"
            className={navMode === 'third-person' ? 'active' : ''}
            onClick={() => onSelectMode('third-person')}
          >
            <User size={15} />
            <span>Third-person</span>
          </button>
          <button
            type="button"
            className={navMode === 'inspect' ? 'active' : ''}
            onClick={() => onSelectMode('inspect')}
          >
            <Eye size={15} />
            <span>Inspect</span>
          </button>
        </div>

        {tourCount > 0 && (
          <button
            type="button"
            className={`panel-toggle ${tourActive ? 'active' : ''}`}
            onClick={onToggleTour}
            aria-pressed={tourActive}
          >
            <Play size={15} />
            <span>{tourActive ? 'Stop tour' : 'Tour'}</span>
          </button>
        )}

        <button
          type="button"
          className={`panel-toggle ${unitsOpen ? 'active' : ''}`}
          onClick={onToggleUnits}
          aria-expanded={unitsOpen}
        >
          <Home size={15} />
          <span>Units ({unitCount})</span>
        </button>

        <button
          type="button"
          className={`panel-toggle ${panelOpen ? 'active' : ''}`}
          onClick={onTogglePanel}
          aria-expanded={panelOpen}
          aria-label={panelOpen ? 'Hide scene controls' : 'Show scene controls'}
        >
          {panelOpen ? <X size={15} /> : <SlidersHorizontal size={15} />}
          <span>{panelOpen ? 'Hide' : 'Controls'}</span>
        </button>

        <button
          type="button"
          className={`panel-toggle icon-only ${settingsOpen ? 'active' : ''}`}
          onClick={onToggleSettings}
          aria-label="Graphics and motion settings"
          aria-expanded={settingsOpen}
        >
          <Settings size={15} />
        </button>
      </div>
    </header>
  )
}
