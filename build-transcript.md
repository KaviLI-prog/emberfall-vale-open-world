# Build transcript — Emberfall Vale (Make the best open world game)

- Built: 2026-12-26 evening CST (local build only; nothing pushed, nothing submitted)
- Bounty: https://make.fun/bounty/best-open-world-game-20261224-0000
- Slug: `best-open-world-game-20261224-0000`
- Deadline: 2026-12-27T00:00:00Z = 2026-12-27 08:00 CST
- Prize: $175 pot, 50 paid places ($35 / $20 / $14 / $11 / $7 / $5×2 / $4×3 / $3×4 / $2×18 / $1×18), no entry fee (verified via public API 2026-12-26 19:41 and 19:52 CST: status open, entryFeeUsd null)
- Judging (bounty text): AI judge compares games pairwise by screenshots and a source outline; entries rank by win rate. Screenshots must show a map, a character, a route, landmarks, a task, and a world crossable on foot or by vehicle.
- Deliverables (bounty text): public GitHub repo (or source bundle) created after the competition opened, OSI license, `main.ts` (Node 22) at root, `vendor/makefun-game.ts` copied from the kit unchanged, `game/` static files with `index.html`, 3–4 screenshots under `screenshots/`, agent transcripts.

## What was built

Original top-down open-world game, Canvas 2D primitives only, no assets, no network:

- `game/src/world.js` — seeded 3600×2600 world: 10 landmarks (Port Saffron, Saffron Lighthouse, Bramblewick, Halloway Windmill, Emberfall Castle, Pinewatch Forest, Starling Observatory, Lake Miren, Ember Market, Sunscar Ruin), 8 roads, 5 biomes, houses, NPCs, pickups, dressing (900-tree scatter culled by biome/road distance).
- `game/src/state.js` — pure simulation: 5-quest chain (parcel → lighthouse → star herbs → beacon → Dawn Bell), walking/sprinting with stamina, drivable dune cart, sword combat vs thorn sprites, NPC dialogue, coins/berries/herbs, day cycle, camera, deterministic screenshot states.
- `game/src/render.js` — renderer: terrain/biomes/fields/sea/lake/river/mountains, roads + gold quest route, lighthouse with rotating beam, windmill, castle with beacon, observatory with telescope and Dawn Bell, market stalls and bunting, harbor boats, depth-sorted characters, HUD (hearts/stamina/coins/quest panel/inventory/minimap), title/map/win screens, dusk/night tint and stars.
- `game/src/main.js` — browser shell: keyboard/mouse, WebAudio synth bleeps, `?shot=` deterministic frames.
- `main.ts` — kit-shaped entry (copies `game/` + `screenshots/` to output, writes `dossier.json` via vendored library). `vendor/makefun-game.ts` copied unchanged from the local kit starter (sha256 dc67187521b24025ff952f8c231485a6eb92d6d71d29edd2a08154ffb4376129, identical to source).
- `screenshots/1-title.jpg` … `4-map.jpg` — 1280×720, 87–172 KB each (under the 256 KiB cap). Cover shows title + route strip over the village; then quest-in-village (character, task panel, minimap route), dune cart on the coast road by the lighthouse/harbor (vehicle), and the full labelled map with gold route.

## Screenshot method (honest note)

The build machine has no browser binary, so screenshots were rendered headlessly from the game's own code: `tools/record.mjs` runs `render.js` against a recording Canvas-2D context (same `makeShotState` frames the browser shows at `?shot=title|village|road|map`), and `tools/rasterize.py` rasterises those exact draw commands at 2× supersampling. They are real renders of the game's code, not mock-ups; before submitting, the same frames can be re-taken in desktop Chrome via `node serve.ts` + `?shot=<name>` if a native capture is preferred.

## Verification (all run locally, 2026-12-26)

- `node --check` on all four game modules: pass.
- `node tools/test.mjs`: **27 passed, 0 failed** — full quest chain end-to-end (mayor → parcel → cart drive → lighthouse delivery → 3 herbs → beacon key → sword kill → beacon lit → Dawn Bell → win), walking/camera, sea collision, deterministic shot states.
- `MAKEFUN_OUTPUT_DIR=/tmp/emberfall-out node main.ts`: exit 0; output contains `game/`, `screenshots/` (4 JPGs) and `dossier.json` (832,223 bytes, cover + 4 images + text).
- `node serve.ts --port 18099` + curl: `GET /` 200 (806 B), `GET /src/render.js` 200 (45,915 B). Server stopped after the check.
- Screenshot draw commands per frame: title 2,323 / village 2,254 / road 2,372 / map 2,549. Final sizes: 146,795 / 171,475 / 159,827 / 87,437 bytes.
- Package size 760 KB total; no file over dossier caps (screenshots ≤ 256 KiB, game/ = 5 files).

## Not done here (submitter steps)

GitHub repo creation/push and the make.fun API submission were intentionally not performed in this build step. Repo must be created after the competition opened (2026-12-24) — a fresh repo satisfies this. See `../INDEX.md` for the exact submit sequence.
