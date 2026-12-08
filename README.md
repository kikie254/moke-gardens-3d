# Moke Gardens 3D

Interactive photorealistic browser-based 3D residential estate world and architectural visualization built with React, TypeScript, Vite, Three.js, React Three Fiber, and Drei.

## Features
- **Photorealistic Architectural Masterplan**: Six 7–8 storey residential blocks (`01 Acacia Court`, `02 Jacaranda Residence`, `03 Cedar Heights`, `04 Olive Terrace`, `05 Moke Pavilion`, `06 Savanna View`) with procedural PBR materials (stucco, stacked stone, concrete slabs, timber, interlocking pavers, aggregate asphalt, turf), recessed windows with sills, cantilevered glass-balustrade balconies, rainwater downpipes, rooftop solar arrays, AC condenser units, and architectural building plaques.
- **Explorable Multi-Storey Interiors**: Walk straight through the open lobbies of **02 Jacaranda Residence** and **05 Moke Pavilion** into tiled reception lobbies, climb the internal 3D staircases, walk the first-floor corridors into furnished **Unit 101** show apartments (living/dining room, kitchen, bedroom, bathroom), and step out onto the courtyard-facing balconies. Non-enterable blocks feature glazed recessed vestibules clearly marked *Resident Access Only*.
- **Full Free-Roam Physics & 4 Camera Modes**:
  - **Aerial**: Orbit, zoom, pan, and jump to estate presets.
  - **First-Person**: Eye-level walking (`WASD`/Arrows), Pointer Lock + drag-to-look, mouse sensitivity slider, `Shift` to run, `Space` to jump, gravity, stair climbing, curb step-up, and 3D wall/obstacle collision sliding.
  - **Third-Person**: Articulated player avatar with collision-aware follow camera.
  - **Inspect**: Click or select any building to orbit and inspect architectural details.
- **Mobile Touch Controls**: Multi-touch virtual analog joystick, touch-drag look, and Sprint/Jump controls.
- **Live Vehicles & Articulated Pedestrians**: Sculpted sedans, SUVs, and compacts with rotating alloy wheels, headlights, and dynamic brake lights that yield to pedestrians and the player; articulated walking pedestrians along sidewalks, cross-paths, and courtyard promenades.
- **5 Time-of-Day Lighting Presets**: `Early Morning`, `Midday`, `Golden Hour`, `Sunset`, and `Night`, plus a continuous time slider driving a Rayleigh sky dome shader, solar arc shadows, stars, streetlights, courtyard bollards, vehicle beams, and interior/window illumination.

## Run locally
Requires Node.js 20+.

```bash
npm install
npm run dev
```

Verify physics, collision boundaries, and multi-storey interior navigation:

```bash
node -e "const esbuild = require('esbuild'); esbuild.buildSync({entryPoints:['scripts/verifyWorld.ts'], bundle:true, platform:'node', format:'cjs', outfile:'dist-verify.cjs'});" && node dist-verify.cjs
```

Build and preview:

```bash
npm run build
npm run preview
```
