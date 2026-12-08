import { useProgress } from '@react-three/drei'

interface LoadingOverlayProps {
  projectName: string
  logoUrl: string
  sceneReady?: boolean
}

export default function LoadingOverlay({
  projectName,
  logoUrl,
  sceneReady = false,
}: LoadingOverlayProps) {
  const { active, progress } = useProgress()

  const assetsDone = !active && (progress >= 100 || progress === 0)
  if (sceneReady && assetsDone) return null

  const pct = sceneReady
    ? Math.min(100, Math.round(progress))
    : active
      ? Math.max(25, Math.min(92, Math.round(progress)))
      : 65

  return (
    <div className="loading-overlay" role="status" aria-live="polite">
      <div className="loading-card">
        <img src={logoUrl} alt="" className="loading-logo" />
        <strong>{projectName}</strong>
        <span>Preparing 3D experience ({pct}%)</span>
        <div className="loading-bar-track">
          <div className="loading-bar-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  )
}
