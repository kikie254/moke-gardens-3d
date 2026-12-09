# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased] - feat/premium-showroom

### Scene and release hardening follow-up

- Resolve Draco and Basis/KTX2 decoder paths through Vite BASE_URL and copy the matching Three.js decoder assets during dev and production setup.
- Clone GLTF mesh geometry and materials per mount, dispose only those clones, and preserve shared cached textures and source GLTF resources across remounts.
- Keep explorable blocks on procedural geometry that matches walk colliders; GLTF-only visuals are restricted to non-explorable blocks.
- Budget interior point lights by quality tier, scope them to the selected block, and keep their count stable across aerial/walk mode changes by setting inactive intensities to zero.
- Add regression tests for GLTF resource ownership and lighting budgets, plus a direct third-person camera-boom collision check.

### Phase 1: Tooling and hygiene

- Added `lint`, `format`, `typecheck`, `test` (Vitest), and `verify` (`tsx scripts/verifyWorld.ts`) scripts to `package.json`.
- Added ESLint (`typescript-eslint`, `eslint-plugin-react-hooks`) and Prettier configurations; resolved lint issues in `LightingAndSky.tsx` and `physics.ts`.
- Converted `scripts/verifyWorld.ts` assertions into Vitest integration tests in `src/scene/__tests__/worldPhysics.test.ts`, including spawn-inside-collider verification.
- Updated `dev` and `preview` scripts to bind locally by default and added `dev:lan` (`--host 0.0.0.0`).
- Added `.github/workflows/ci.yml` running `npm ci`, `lint`, `typecheck`, `test`, and `build`.
- Added `engines.node >= 22.12`, MIT `LICENSE`, `.env.example`, `public/favicon.svg`, and SEO/Open Graph/Twitter/safe-area metadata in `index.html`.
- Upgraded `three` (`^0.171.0` -> `^0.172.0`), `@types/three`, and `@react-three/fiber` (`^8.17.10` -> `^8.18.0`); kept `@react-three/drei` on `^9.122.0` (latest React 18-compatible release; `drei@10` and `fiber@9` require React 19, and `three >=0.173` risks compatibility breaks with `three-stdlib` in `drei@9`).

### Phase 2: Data-driven projects

- Added `src/config/schema.ts` with a Zod `ProjectConfigSchema` covering `brand`, `contact`, `currency`, `blocks[]`, `units[]`, `tour[]`, and optional `site` layout overrides with referential integrity validation.
- Added `src/config/ProjectContext.tsx` (`ProjectProvider`, `useProject()`) loading `?project=<id>` (default `moke-gardens`) with an actionable validation/load error screen.
- Extracted all Moke Gardens data out of `estateLayout.ts`, `Buildings.tsx`, and `App.tsx` into `public/projects/moke-gardens.json`, keeping pure procedural layout & physics generation in `buildEstateLayout` / `buildWorldPhysicsData`.
- Added `public/projects/sample-estate.json` (3-block estate), SVG logos/poster, floorplan SVGs in `public/floorplans/`, and `docs/NEW_PROJECT.md`.

### Phase 3: Sales features

- Added Unit Explorer panel (`src/ui/UnitPanel.tsx`) with type, status, and price filters, floor plan previews, specs, status badges, and camera fly-to on unit selection.
- Added 3D status colouring overlay and clickable floor-level unit markers on building facades (`src/scene/Buildings.tsx`).
- Added Lead Capture & WhatsApp integration (`src/ui/LeadForm.tsx`, `src/services/leads.ts`) posting to `VITE_LEADS_ENDPOINT` with `mailto:` fallback and warning log when unset.
- Added interactive Payment-Plan Calculator (`src/utils/paymentPlan.ts`) computing deposit, loan amount, and monthly instalment.
- Added Guided Tour mode (`src/ui/TourOverlay.tsx`) with smooth camera flythroughs (`src/scene/CameraController.tsx`), captions, pause/resume, and next/previous controls.
- Added deep-link URL hash persistence (`#unit=`, `#view=`, `#time=`) in `src/utils/deepLinks.ts` with a Copy link action.
- Added M-Pesa STK Push payment stub (`PaymentProvider`, `MpesaStkProvider` in `src/services/payments.ts`) and backend contract docs (`docs/MPESA.md`).
- Added pluggable analytics wrapper (`src/services/analytics.ts`) with optional Plausible support and unit tests (`src/utils/__tests__/salesUtils.test.ts`).

### Phase 4: Premium visuals

- Added `@react-three/postprocessing` (`N8AO`, subtle `Bloom`, `Vignette`, `SMAA`) in `src/scene/PostEffects.tsx`, quality-tiered and reduced-motion aware.
- Enhanced `LightingAndSky.tsx` with a time-of-day-responsive procedural `Environment` (`Lightformer` rig) and quality-gated shadow map / IBL resolutions while preserving the Rayleigh sky dome.
- Added `PerformanceMonitor` auto-tiering (`low`, `medium`, `high`) in `src/scene/quality.ts` & `DevelopmentScene.tsx` plus a `SettingsMenu` (`Auto / Low / Medium / High` and `Reduce motion`).
- Added branded `LoadingOverlay` (`useProgress`), intro `Splash` (logo, "Start tour", "Explore freely"), and WebGL-unsupported `WebGLFallback` with poster image and direct contact CTAs.
- Added optional Draco/KTX2 GLTF block model loading (`src/scene/BlockGltfModel.tsx`) via `blocks[].modelUrl` with procedural fallback.
- Added quality-gated `MeshReflectorMaterial` on explorable lobby floors (`Interiors.tsx`) and polished storefront glass & night warmth (`Buildings.tsx`).

### Phase 5: UI redesign

- Redesigned UI in modern glassmorphism driven by `--brand-primary`, `--brand-accent`, and `--brand-font` CSS variables (`src/styles.css`), sentence-case copy, and single-font `Manrope` loading (`display=swap`).
- Split `App.tsx` into modular components under `src/ui/` (`TopBar`, `ControlPanel`, `UnitPanel`, `TourOverlay`, `Splash`, `LeadForm`, `SettingsMenu`, `LoadingOverlay`) backed by `src/state/showroomStore.ts`.
- Added mobile-first bottom sheets below `768px`, `44px` minimum touch targets, safe-area insets, and landscape virtual joystick layout.
- Added visible `:focus-visible` focus rings, `aria-live` announcements for zone and tour updates, `Escape` / arrow-key navigation, and a `Reduce motion` setting.

### Phase 6: Performance and robustness

- Added a uniform-grid spatial index (`createColliderGrid`, `queryColliderGrid`) in `src/scene/physics.ts` and wired it into `resolveHorizontalBoxes`, `sampleCeilingHeight`, `resolveCameraBoomCollision`, and `pushCameraOutOfBoxes` with reused scratch `Vector3`s; verified exact equivalence against brute-force across sampled exterior, interior, and camera-boom trajectories in Vitest.
- Standardized `dt` clamping (`Math.min(delta, 1 / 30)`) across camera, physics, avatar, pedestrian, and vehicle loops.
- Converted parked vehicles (`InstancedParkedCars` in `Vehicles.tsx`) and garden bed shrubs/flowers (`EnvironmentAndRoads.tsx`) to `InstancedMesh`, shared pedestrian geometries/materials (`Pedestrians.tsx`), and added `useEffect` disposal on unmount.
- Configured `vite.config.ts` `manualChunks` (`vendor-three`, `vendor-r3f`, `vendor-postprocessing`, `vendor-react`, `vendor-ui`) and lazy-loaded `PostEffects` alongside `Interiors`.
- Updated `README.md` with full setup, env vars, and verification instructions.

### Room-by-room interior navigation

- Added direct room destinations for the currently modelled lobby, corridor, living room, dining area, kitchenette, bedroom, bathroom, and balcony in both explorable show blocks.
- Added a persistent, horizontally scrollable in-scene room navigator for desktop and mobile, plus room-aware location labels.
- Expanded spawn-clearance regression coverage to every direct room destination. Additional apartment types remain explicitly out of scope until approved architectural plans are available.
