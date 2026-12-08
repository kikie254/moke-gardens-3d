# Onboarding a New Client Project (Under 1 Hour)

Every showroom project is driven entirely by a single JSON file in `public/projects/<project-id>.json` and loaded dynamically via `?project=<project-id>`. No TypeScript or React code changes are required.

## 1. Prepare Brand & Unit Assets (~15 min)
1. Place the client logo in `public/projects/<project-id>-logo.svg` (or `.png`).
2. Optionally place a WebGL fallback poster image in `public/projects/<project-id>-poster.svg` (or `.jpg`).
3. Place unit floor plan images in `public/floorplans/` (SVG, PNG, or WebP).
4. Optional: if custom 3D block models are available, place Draco/KTX2-compressed `.glb` files in `public/models/` and set `blocks[].modelUrl`.

## 2. Create `public/projects/<project-id>.json` (~25 min)
Copy `public/projects/sample-estate.json` (minimal) or `public/projects/moke-gardens.json` (full custom site layout) and update:
- `id`: URL slug matching the filename (`?project=<id>`).
- `name`, `tagline`, `subtitle`, `footerText`.
- `brand`: `logoUrl`, `shortMark`, `primaryColor`, `accentColor`, `font`, `posterUrl`.
- `contact`: `whatsapp` (digits with country code, e.g. `254712345678`), `email`, `phone`.
- `currency` (e.g. `"KES"`, `"USD"`) and `locale` (e.g. `"en-KE"`).
- `blocks[]`: `id`, `number`, `name`, `subtitle`, `floors`, `position` `[x, y, z]`, `rotation` (radians around Y; `0` faces `+Z`, `3.14159` faces `-Z`), `size` `{ width, depth, floorHeight }`, `hasExplorableInterior`, colours, and optional `modelUrl`.
- `units[]`: `id`, `blockId` (must match a block `id`), `floor`, `label`, `type`, `areaSqm`, `bedrooms`, `bathrooms`, `price`, `status` (`"available" | "reserved" | "sold"`), `floorPlanUrl`, and `viewpoint` (`{ position, target }`).
- `tour[]`: ordered guided-tour stops with `id`, `title`, `caption`, `duration` (seconds), `position`, `target`, and optional `hour` & `blockId`.

If you omit `site`, the engine automatically derives estate bounds, perimeter walls, perimeter trees, and street lighting around your `blocks[]`.

## 3. Validate & Preview (~10 min)
1. Start the dev server:
   ```bash
   npm run dev
   ```
2. Open `http://localhost:5173/?project=<project-id>`.
3. If any field fails `ProjectConfigSchema` validation (e.g. invalid hex colour or unknown `blockId`), the app displays an exact list of validation errors on screen.
4. Check deep links (`#unit=<id>&time=17.25`), WhatsApp message text, and mobile layout in DevTools.
