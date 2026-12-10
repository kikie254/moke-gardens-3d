# Moke Gardens 3D — White-Label Real-Estate Showroom

Interactive browser-based 3D architectural showroom and sales platform built with React 18, TypeScript, Vite, Three.js, React Three Fiber, Drei, and `@react-three/postprocessing`.

## Key Features
- **Data-Driven Multi-Project Config (`?project=<id>`)**: Load any property development from `public/projects/<id>.json` validated at runtime with Zod (`src/config/schema.ts`), including custom branding, colours, contact details, blocks, units, and guided tours—no code edits required. See [`docs/NEW_PROJECT.md`](docs/NEW_PROJECT.md).
- **Sales & Conversion Tools**:
  - **Unit Explorer & 3D Status Overlay**: Filter units by type, status (`available` / `reserved` / `sold`), and max price; fly to any unit viewpoint; view floor plans; toggle 3D availability markers.
  - **Lead Capture & WhatsApp**: Submit enquiries (`VITE_LEADS_ENDPOINT` with `mailto:` fallback) or open pre-filled WhatsApp chats per unit.
  - **Payment-Plan Calculator**: Interactive deposit %, term, and interest rate monthly instalment estimator.
  - **Guided Tour Mode**: Scripted multi-stop camera flythrough with captions, pause/resume, and keyboard controls.
  - **Deep Links**: URL hash persistence (`#unit=<id>&view=<preset>&time=<hour>`) and one-click link copying.
  - **M-Pesa Reservation Stub**: Client-side `MpesaStkProvider` (`VITE_PAYMENTS_ENDPOINT`); backend Daraja STK Push contract documented in [`docs/MPESA.md`](docs/MPESA.md).
  - **Pluggable Analytics**: `track(event, props)` with optional Plausible integration (`VITE_PLAUSIBLE_DOMAIN`).
- **Interactive Finish Comparison**: During a walkable interior visit, compare warm oak, natural stone and dark walnut schemes. The selection updates the live procedural interior floor, tile, plaster and timber materials; it is labelled as a concept preview rather than an approved specification.
- **4 Camera Modes & Free-Roam Physics**:
  - **Aerial**, **First-Person** (WASD, Pointer Lock, drag-to-look, jump, stairs, 3D uniform-grid collision), **Third-Person** (articulated avatar + boom collision), and **Inspect**.
  - **Six-Block 3D Visits**: All six Moke Gardens blocks expose walkable lobbies and first-floor concept layouts. Jacaranda Residence and Moke Pavilion also have furnished 1-bedroom show-apartment walkthroughs covering the living room, dining area, kitchenette, bedroom, bathroom, and balcony. The other four blocks use shared illustrative concept geometry; these are not approved 2-bedroom, 3-bedroom, duplex, or penthouse plans. Visitors can roam in first- or third-person, use guided stops, and jump directly to the available spaces.
  - **Mobile-First Controls**: Bottom-sheet panels below 768px, 44px touch targets, safe-area insets, and landscape-aware virtual analog joystick.
- **Tiered Visuals & Performance**:
  - `PerformanceMonitor` auto-tiering (`low` / `medium` / `high`) + manual override and `Reduce motion` accessibility toggle.
  - Quality-gated `N8AO`, `Bloom`, `Vignette`, `SMAA`, `MeshReflectorMaterial` lobby floors, time-of-day procedural IBL `Environment`, Rayleigh sky dome, and optional Draco/KTX2 GLTF block overrides (`blocks[].modelUrl`).

## Run Locally
Requires **Node.js >= 22.12.0** (matches the package engine constraint and CI runtime).

```bash
npm install
cp .env.example .env   # optional: configure endpoints & analytics
npm run dev
```

Open:
- Default project: `http://localhost:5173/?project=moke-gardens`
- Sample 3-block estate: `http://localhost:5173/?project=sample-estate`
- LAN preview on mobile devices: `npm run dev:lan`

## Verification & Build

```bash
npm run lint
npm run typecheck
npm run test
npm run verify
npm run build
npm run preview
```

## Environment Variables
See [`.env.example`](.env.example):
- `VITE_LEADS_ENDPOINT` — POST endpoint for enquiry submissions (falls back to `mailto:` if unset).
- `VITE_PAYMENTS_ENDPOINT` — Backend proxy endpoint for M-Pesa STK Push deposits (never store Daraja credentials in client env vars).
- `VITE_PLAUSIBLE_DOMAIN` / `VITE_PLAUSIBLE_SCRIPT_URL` — Optional Plausible analytics domain.
