import { useEffect, useRef, useState } from 'react'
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
  const [stickValue, setStickValue] = useState(0)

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
    setStickValue(Math.round(Math.min(1, dist / maxRadius) * 100))
    walkInputRef.current.moveX = dx / maxRadius
    walkInputRef.current.moveZ = -dy / maxRadius
  }

  const resetStick = () => {
    activePointerRef.current = null
    setStickValue(0)
    if (knobRef.current) knobRef.current.style.transform = 'translate3d(0px, 0px, 0)'
    walkInputRef.current.moveX = 0
    walkInputRef.current.moveZ = 0
  }

  useEffect(() => () => {
    activePointerRef.current = null
    applyKnobTransform(0, 0)
    walkInputRef.current.moveX = 0
    walkInputRef.current.moveZ = 0
    walkInputRef.current.sprint = false
    walkInputRef.current.jump = false
  }, [walkInputRef])

  return (
    <div className="touch-controls" aria-label="Touch movement controls">
      <div
        ref={baseRef}
        className="joystick-base"
        role="slider"
        aria-label="Movement joystick"
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={stickValue}
        aria-valuetext="Movement"
        tabIndex={0}
        onKeyDown={(e) => {
          const step = 0.25
          if (e.key === 'ArrowUp') walkInputRef.current.moveZ = Math.min(1, walkInputRef.current.moveZ + step)
          else if (e.key === 'ArrowDown') walkInputRef.current.moveZ = Math.max(-1, walkInputRef.current.moveZ - step)
          else if (e.key === 'ArrowLeft') walkInputRef.current.moveX = Math.max(-1, walkInputRef.current.moveX - step)
          else if (e.key === 'ArrowRight') walkInputRef.current.moveX = Math.min(1, walkInputRef.current.moveX + step)
          else if (e.key === 'Escape' || e.key === ' ') {
            walkInputRef.current.moveX = 0
            walkInputRef.current.moveZ = 0
          } else return
          e.preventDefault()
          setStickValue(Math.round(Math.hypot(walkInputRef.current.moveX, walkInputRef.current.moveZ) * 100))
        }}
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
        onPointerCancel={(e) => {
          if (activePointerRef.current === e.pointerId) resetStick()
        }}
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
