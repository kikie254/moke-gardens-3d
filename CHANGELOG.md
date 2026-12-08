# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased] - feat/premium-showroom

### Phase 1: Tooling and hygiene
- Added `lint`, `format`, `typecheck`, `test` (Vitest), and `verify` (`tsx scripts/verifyWorld.ts`) scripts to `package.json`.
- Added ESLint (`typescript-eslint`, `eslint-plugin-react-hooks`) and Prettier configurations; resolved lint issues in `LightingAndSky.tsx` and `physics.ts`.
- Converted `scripts/verifyWorld.ts` assertions into Vitest integration tests in `src/scene/__tests__/worldPhysics.test.ts`, including spawn-inside-collider verification.
- Updated `dev` and `preview` scripts to bind locally by default and added `dev:lan` (`--host 0.0.0.0`).
- Added `.github/workflows/ci.yml` running `npm ci`, `lint`, `typecheck`, `test`, and `build`.
- Added `engines.node >= 20`, MIT `LICENSE`, `.env.example`, `public/favicon.svg`, and SEO/Open Graph/Twitter/safe-area metadata in `index.html`.
- Upgraded `three` (`^0.171.0` -> `^0.172.0`), `@types/three`, and `@react-three/fiber` (`^8.17.10` -> `^8.18.0`); kept `@react-three/drei` on `^9.122.0` (latest React 18-compatible release; `drei@10` and `fiber@9` require React 19, and `three >=0.173` risks compatibility breaks with `three-stdlib` in `drei@9`).
