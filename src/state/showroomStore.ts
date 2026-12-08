import { useSyncExternalStore } from 'react'
import { UnitConfig } from '../config/schema'
import { NavMode, ViewpointRequest } from '../scene/CameraController'
import { SceneLayers } from '../scene/DevelopmentScene'
import {
  QualityPreference,
  QualityTier,
  detectInitialQualityTier,
} from '../scene/quality'

export type NavSection =
  | 'overview'
  | 'buildings'
  | 'interiors'
  | 'environment'
  | 'settings'

export interface EnquiryModalState {
  unit: UnitConfig | null
  mode: 'enquiry' | 'reserve'
}

export interface ShowroomState {
  initializedForProject: string | null
  hour: number
  navMode: NavMode
  activeSection: NavSection
  selectedBuildingId: string
  selectedUnitId: string | null
  showStatusOverlay: boolean
  mouseSensitivity: number
  panelOpen: boolean
  unitsOpen: boolean
  settingsOpen: boolean
  showSplash: boolean
  tourActive: boolean
  tourIndex: number
  tourPaused: boolean
  zoneLabel: string
  pointerLocked: boolean
  layers: SceneLayers
  qualityPref: QualityPreference
  autoTier: QualityTier
  prefersReducedMotion: boolean
  enquiryModal: EnquiryModalState | null
  viewpoint: ViewpointRequest | null
  activePreset: string | undefined
}

const initialReducedMotion =
  typeof window !== 'undefined' &&
  Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)

let state: ShowroomState = {
  initializedForProject: null,
  hour: 14.5,
  navMode: 'aerial',
  activeSection: 'overview',
  selectedBuildingId: '',
  selectedUnitId: null,
  showStatusOverlay: false,
  mouseSensitivity: 1.0,
  panelOpen: false,
  unitsOpen: false,
  settingsOpen: false,
  showSplash: true,
  tourActive: false,
  tourIndex: 0,
  tourPaused: false,
  zoneLabel: 'Estate Grounds',
  pointerLocked: false,
  layers: {
    buildings: true,
    landscape: true,
    vehicles: true,
    roads: true,
    pedestrians: true,
  },
  qualityPref: 'auto',
  autoTier: detectInitialQualityTier(),
  prefersReducedMotion: initialReducedMotion,
  enquiryModal: null,
  viewpoint: null,
  activePreset: undefined,
}

const listeners = new Set<() => void>()

function emit() {
  listeners.forEach((l) => l())
}

export function getShowroomState(): ShowroomState {
  return state
}

export function setShowroomState(
  updater: Partial<ShowroomState> | ((prev: ShowroomState) => Partial<ShowroomState>),
): void {
  const patch = typeof updater === 'function' ? updater(state) : updater
  state = { ...state, ...patch }
  emit()
}

export function subscribeShowroom(listener: () => void): () => void {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useShowroomStore(): ShowroomState {
  return useSyncExternalStore(subscribeShowroom, getShowroomState, getShowroomState)
}
