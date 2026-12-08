# Moke Gardens 3D

Interactive browser-based 3D architectural concept viewer built with React, Three.js, React Three Fiber, TypeScript and Vite.

## Features
- Orbit, zoom and pan navigation
- Adjustable time of day with morning, afternoon and night presets
- Day/night lighting and night sky
- Visibility controls for buildings, landscape, vehicles and roads
- GLB scene export
- Responsive control panel

## Run locally
Requires Node.js 20+.

```bash
npm install
npm run dev
```

Build and preview:

```bash
npm run build
npm run preview
```

## Model accuracy
This is a procedural concept reconstruction based on a reference image, not a surveyed BIM model. Dimensions, floor plans and unseen facade details are approximations. Verify against architectural drawings before construction or planning use.

The GLB export contains scene geometry; the web UI and runtime controls are not included.
