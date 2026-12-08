import { useRef, useState } from 'react'
import { ArrowUp, RotateCcw, Zap } from 'lucide-react'
import { WalkInput } from '../scene/CameraController'

interface VirtualJoystickProps {
  walkInputRef: React.MutableRefObject<WalkInput>
}

export default function VirtualJoystick({ walkInputRef }: VirtualJoystickProps) {
  const baseRef = useRef<HTMLDivElement | null>(null)
  const knobRef = useRef<HTMLDivElement | null>(null)
  const activePointerRef = useRef<number | null>(null)
  const [sprintOn, setSprintOn] = useState(false)

  const maxRadius = 36

  const applyKnobTransform = (dx: number, dy: number) => {
    if (knobRef.current) {
      knobRef.current.style.transform = `translate3d(${dx}px, ${dy}px, 0)`
    }
  }

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current
    if (!el) return
    const rect = el.getBoundingClientRect()
    const cx = rect.left + rect.width / 2
    const cy = rect.top + rect.height / 2
    let dx = clientX - cx
    let dy = clientY - cy
    const dist = Math.hypot(dx, dy)
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius
      dy = (dy / dist) * maxRadius
    }
    applyKnobTransform(dx, dy)
    walkInputRef.current.moveX = dx / maxRadius
    walkInputRef.current.moveZ = -dy / maxRadius
  }

  const resetStick = () => {
    activePointerRef.current = null
    applyKnobTransform(0, 0)
    walkInputRef.current.moveX = 0
    walkInputRef.current.moveZ = 0
  }

  return (
    <div className="touch-controls" aria-label="Touch movement controls">
      <div
        ref={baseRef}
        className="joystick-base"
        role="slider"
        aria-label="Movement joystick"
        aria-valuetext="Move"
        onPointerDown={(e) => {
          e.stopPropagation()
          activePointerRef.current = e.pointerId
          e.currentTarget.setPointerCapture(e.pointerId)
          updateStick(e.clientX, e.clientY)
        }}
        onPointerMove={(e) => {
          if (activePointerRef.current !== e.pointerId) return
          e.stopPropagation()
          updateStick(e.clientX, e.clientY)
        }}
        onPointerUp={(e) => {
          if (activePointerRef.current !== e.pointerId) return
          e.stopPropagation()
          resetStick()
        }}
        onPointerCancel={resetStick}
      >
        <div ref={knobRef} className="joystick-knob" />
      </div>

      <div className="touch-action-btns">
        <button
          type="button"
          className="touch-action-btn"
          aria-label="Recover player position"
          title="Return to the last safe position"
          onClick={() => window.dispatchEvent(new Event('showroom:recover-player'))}
        >
          <RotateCcw size={15} />
          <span>Recover</span>
        </button>
        <button
          type="button"
          className={`touch-action-btn ${sprintOn ? 'active' : ''}`}
          aria-label="Toggle run speed"
          onClick={() => {
            const next = !sprintOn
            setSprintOn(next)
            walkInputRef.current.sprint = next
          }}
        >
          <Zap size={15} />
          <span>{sprintOn ? 'Run' : 'Walk'}</span>
        </button>

        <button
          type="button"
          className="touch-action-btn"
          aria-label="Jump"
          onPointerDown={(e) => {
            e.stopPropagation()
            walkInputRef.current.jump = true
          }}
        >
          <ArrowUp size={15} />
          <span>Jump</span>
        </button>
      </div>
    </div>
  )
}
