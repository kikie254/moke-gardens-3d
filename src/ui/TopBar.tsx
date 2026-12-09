import { useEffect, useState } from 'react'
import {
  Building2,
  Compass,
  DoorOpen,
  Home,
  Maximize2,
  Minimize2,
  RotateCcw,
  SlidersHorizontal,
  Sun,
} from 'lucide-react'
import { NavSection } from '../state/showroomStore'

interface TopBarProps {
  projectName: string
  tagline: string
  logoUrl: string
  shortMark: string
  activeSection: NavSection
  panelOpen: boolean
  unitCount: number
  unitsOpen: boolean
  onSelectSection: (section: NavSection) => void
  onToggleUnits: () => void
  onResetView: () => void
}

const NAV_ITEMS: Array<{
  id: NavSection
  label: string
  mobileLabel: string
  icon: typeof Compass
}> = [
  { id: 'overview', label: 'Estate Overview', mobileLabel: 'Overview', icon: Compass },
  { id: 'buildings', label: 'Buildings', mobileLabel: 'Buildings', icon: Building2 },
  { id: 'interiors', label: 'Explore Interiors', mobileLabel: 'Interiors', icon: DoorOpen },
  { id: 'environment', label: 'Environment', mobileLabel: 'Sky', icon: Sun },
  { id: 'settings', label: 'Advanced Settings', mobileLabel: 'Settings', icon: SlidersHorizontal },
]

export default function TopBar({
  projectName,
  tagline,
  logoUrl,
  shortMark,
  activeSection,
  panelOpen,
  unitCount,
  unitsOpen,
  onSelectSection,
  onToggleUnits,
  onResetView,
}: TopBarProps) {
  const [isFullscreen, setIsFullscreen] = useState(false)

  useEffect(() => {
    const syncFullscreen = () => setIsFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', syncFullscreen)
    return () => document.removeEventListener('fullscreenchange', syncFullscreen)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await document.documentElement.requestFullscreen()
    } catch {
      // Fullscreen may be unavailable in embedded or permission-restricted browsers.
    }
  }

  return (
    <>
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

        <nav className="desktop-nav" aria-label="Primary navigation">
          <div className="mode-switch" role="group" aria-label="Showroom sections">
            {NAV_ITEMS.map(({ id, label, icon: Icon }) => {
              const isActive =
                id === 'overview'
                  ? activeSection === 'overview' && !panelOpen && !unitsOpen
                  : activeSection === id && panelOpen
              return (
                <button
                  key={id}
                  type="button"
                  className={isActive ? 'active' : ''}
                  onClick={() => onSelectSection(id)}
                  aria-pressed={isActive}
                >
                  <Icon size={15} />
                  <span>{label}</span>
                </button>
              )
            })}
          </div>
        </nav>

        <div className="topbar-actions">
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
            className="panel-toggle"
            onClick={onResetView}
            title="Reset camera to Aerial overview"
            aria-label="Reset View"
          >
            <RotateCcw size={15} />
            <span className="reset-label">Reset View</span>
          </button>

          <button
            type="button"
            className="panel-toggle"
            onClick={toggleFullscreen}
            title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            aria-pressed={isFullscreen}
          >
            {isFullscreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            <span className="reset-label">{isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}</span>
          </button>
        </div>
      </header>

      <nav className="mobile-nav-dock" aria-label="Mobile navigation">
        {NAV_ITEMS.map(({ id, mobileLabel, icon: Icon }) => {
          const isActive =
            id === 'overview'
              ? activeSection === 'overview' && !panelOpen && !unitsOpen
              : activeSection === id && panelOpen
          return (
            <button
              key={id}
              type="button"
              className={isActive ? 'active' : ''}
              onClick={() => onSelectSection(id)}
              aria-pressed={isActive}
            >
              <Icon size={17} />
              <span>{mobileLabel}</span>
            </button>
          )
        })}
      </nav>
    </>
  )
}
