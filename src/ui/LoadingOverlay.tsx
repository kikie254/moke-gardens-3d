import { useProgress } from '@react-three/drei'

interface LoadingOverlayProps {
  projectName: string
  logoUrl: string
}

export default function LoadingOverlay({
  projectName,
  logoUrl,
}: LoadingOverlayProps) {
  const { active, progress } = useProgress()

  if (!active && progress >= 100) return null

  const pct = Math.min(100, Math.round(progress))

  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-card">
        <img src={logoUrl} alt="" className="loading-logo" />
        <strong>{projectName}</strong>
        <span>Preparing 3D showroom ({pct}%)</span>
        <div className="loading-bar-track">
          <div className="loading-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  )
}
