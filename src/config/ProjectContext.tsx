import React, { createContext, useContext, useEffect, useMemo, useState } from 'react'
import { buildEstateLayout, EstateLayoutData } from '../scene/estateLayout'
import { ProjectConfig, ProjectConfigSchema } from './schema'

export interface ProjectContextValue {
  project: ProjectConfig
  layout: EstateLayoutData
  projectId: string
}

const ProjectContext = createContext<ProjectContextValue | null>(null)

function resolveRequestedProjectId(): string {
  if (typeof window === 'undefined') return 'moke-gardens'
  const params = new URLSearchParams(window.location.search)
  const raw = params.get('project')?.trim()
  if (!raw) return 'moke-gardens'
  return raw
}

function isSafeProjectId(id: string): boolean {
  return /^[a-zA-Z0-9_-]+$/.test(id)
}

export function useProject(): ProjectContextValue {
  const ctx = useContext(ProjectContext)
  if (!ctx) {
    throw new Error('useProject must be used inside a ProjectProvider')
  }
  return ctx
}

export function ProjectProvider({ children }: { children: React.ReactNode }) {
  const projectId = useMemo(() => resolveRequestedProjectId(), [])
  const [project, setProject] = useState<ProjectConfig | null>(null)
  const [errorDetails, setErrorDetails] = useState<string[] | null>(null)
  const [loading, setLoading] = useState(true)

  const [reloadNonce, setReloadNonce] = useState(0)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      setErrorDetails(null)

      if (!isSafeProjectId(projectId)) {
        setErrorDetails([
          `Invalid project identifier "${projectId}". Only letters, numbers, hyphens, and underscores are allowed.`,
        ])
        setLoading(false)
        return
      }

      const base = import.meta.env.BASE_URL || '/'
      const url = `${base.endsWith('/') ? base : `${base}/`}projects/${projectId}.json`

      try {
        const res = await fetch(url, { cache: 'no-cache' })
        if (!res.ok) {
          throw new Error(`Could not load project configuration (${res.status} ${res.statusText}) at ${url}`)
        }
        const json: unknown = await res.json()
        const parsed = ProjectConfigSchema.safeParse(json)
        if (!parsed.success) {
          const issues = parsed.error.issues.map((issue) => {
            const path = issue.path.length > 0 ? issue.path.join('.') : 'root'
            return `${path}: ${issue.message}`
          })
          if (!cancelled) {
            setErrorDetails(issues)
            setLoading(false)
          }
          return
        }

        if (!cancelled) {
          setProject(parsed.data)
          setLoading(false)
        }
      } catch (err) {
        if (!cancelled) {
          const msg = err instanceof Error ? err.message : 'Unknown configuration error'
          setErrorDetails([msg])
          setLoading(false)
        }
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [projectId, reloadNonce])

  useEffect(() => {
    if (!project) return
    document.title = `${project.name} — 3D Real-Estate Showroom`
    const root = document.documentElement
    root.style.setProperty('--brand-primary', project.brand.primaryColor)
    root.style.setProperty('--brand-accent', project.brand.accentColor)
    root.style.setProperty('--brand-font', `'${project.brand.font}', 'DM Sans', sans-serif`)
  }, [project])

  const layout = useMemo(() => (project ? buildEstateLayout(project) : null), [project])

  if (loading) {
    return (
      <div className="config-status-screen" role="status" aria-live="polite">
        <div className="config-status-card config-brand-boot">
          <img
            src="/projects/moke-gardens-logo.svg"
            alt="Moke Gardens"
            className="splash-logo"
          />
          <span className="eyebrow">MOKE GARDENS</span>
          <h1>Explore the development in interactive 3D</h1>
          <p>Loading masterplan, residences, and live unit availability…</p>
          <div className="config-spinner" aria-hidden="true" />
        </div>
      </div>
    )
  }

  if (errorDetails || !project || !layout) {
    return (
      <div className="config-status-screen" role="alert">
        <div className="config-status-card config-error-card">
          <span className="config-error-badge">Configuration Error</span>
          <h1>Unable to load project “{projectId}”</h1>
          <p>
            Verify that <code>public/projects/{projectId}.json</code> exists and matches the
            ProjectConfig schema.
          </p>
          {errorDetails && errorDetails.length > 0 && (
            <ul className="config-error-list">
              {errorDetails.slice(0, 12).map((item, idx) => (
                <li key={idx}>{item}</li>
              ))}
            </ul>
          )}
          <div className="config-error-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={() => setReloadNonce((n) => n + 1)}
            >
              Retry loading
            </button>
            <a href="?project=moke-gardens" className="config-reset-btn">
              Load default project
            </a>
          </div>
        </div>
      </div>
    )
  }

  return (
    <ProjectContext.Provider value={{ project, layout, projectId }}>
      {children}
    </ProjectContext.Provider>
  )
}
