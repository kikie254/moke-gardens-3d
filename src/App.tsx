import { Suspense, lazy, useCallback, useEffect, useMemo, useRef } from 'react'
import { Compass, Footprints, MapPin, User } from 'lucide-react'
import type { SceneLayers } from './scene/DevelopmentScene'
import { computeLighting } from './scene/LightingAndSky'
import { getQualityProfile } from './scene/quality'
import { useProject } from './config/ProjectContext'
import { UnitConfig } from './config/schema'
import { InteriorSpot, NavMode, ViewpointPreset, WalkInput } from './scene/CameraController'
import { track } from './services/analytics'
import {
  NavSection,
  getShowroomState,
  setShowroomState,
  useShowroomStore,
} from './state/showroomStore'
import { buildHashState, parseHashState } from './utils/deepLinks'
import ControlPanel from './ui/ControlPanel'
import LeadForm from './ui/LeadForm'
import AnalyticsConsent from './ui/AnalyticsConsent'
import Splash from './ui/Splash'
import TopBar from './ui/TopBar'
import TourOverlay from './ui/TourOverlay'
import UnitPanel from './ui/UnitPanel'
import VirtualJoystick from './ui/VirtualJoystick'
import ExperienceDock from './ui/ExperienceDock'

const LazyDevelopmentScene = lazy(() => import('./scene/DevelopmentScene'))

const VALID_VIEW_PRESETS = new Set<ViewpointPreset>([
  'aerial',
  'courtyard',
  'entrance',
  'jacaranda-lobby',
  'unit-101',
  'balcony',
])

const ROOM_QUICK_LINKS: Array<{ spot: InteriorSpot; label: string; zone: string }> = [
  { spot: 'lobby', label: 'Lobby', zone: 'Ground Lobby' },
  { spot: 'corr¶»§q«^