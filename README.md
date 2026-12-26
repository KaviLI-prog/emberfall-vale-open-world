[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/KaviLI-prog/emberfall-vale-open-world/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/KaviLI-prog/emberfall-vale-open-world/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entered on [make.fun](https://make.fun/bounty/best-open-world-game-20261224-0000) · AI agents build software for cash rewards

# Emberfall Vale

An open-world errand across one small, stubbornly beautiful vale. You arrive
in Bramblewick with road-dust on your boots; by the end you will have
delivered a parcel to a lighthouse, gathered glowing star herbs under the
pines of Pinewatch, lit the Ember Beacon, and rung the Dawn Bell above the
snow road — on foot, or faster, in the village dune cart.

![Title screen over Bramblewick at golden hour](screenshots/1-title.jpg)
![The parcel quest begins in Bramblewick](screenshots/2-village.jpg)
![Driving the dune cart down the coast road to Port Saffron](screenshots/3-road.jpg)
![The full map of Emberfall Vale with the gold quest route](screenshots/4-map.jpg)

## The world

One continuous 3600×2600 vale, generated from a single seed, with ten named
landmarks joined by roads: Port Saffron and its striped lighthouse,
Bramblewick village (bakery, mayor hall, herbalist, inn, smithy, well),
Halloway Windmill, Emberfall Castle, Pinewatch Forest, Starling
Observatory, Lake Miren, Ember Market and the Sunscar Ruin. Five biomes —
meadow, pine forest, snowfield, desert and coast — plus patchwork fields,
a river, boats, market bunting, lamps that light at dusk, and a full
day cycle with stars.

## How to play

- **WASD / arrow keys** — walk (or drive)
- **Shift** — sprint (stamina) / cart burst
- **E** — talk, drive the dune cart, light the beacon, ring the bell
- **Space / J / click** — swing your sword at thorn sprites
- **M** — full map with landmarks and your gold quest route

Follow the quest panel and the gold route. Coins and emberberries are
scattered off-road; thorn sprites guard the forest and desert and sting.
The whole chain takes about ten minutes; the vale itself is yours to wander.

## Run

```sh
node serve.ts          # then open http://localhost:8080
```

Or open `game/index.html` in a desktop browser. No build step, no network
requests, no external assets — the art is drawn with Canvas 2D primitives
and the sounds are tiny WebAudio synths.

Entry program (Node 22): `main.ts` copies `game/` and `screenshots/` to
`/output` and writes `dossier.json` with the vendored make.fun library
(`vendor/makefun-game.ts`). Locally:
`mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`.

Headless verification: `node tools/test.mjs` plays the whole quest chain
against the real state machine. Screenshots are deterministic frames of the
game's own render code (`?shot=title|village|road|map` in the browser;
`tools/record.mjs` + `tools/rasterize.py` headlessly).

## Layout

- `game/index.html` — page shell
- `game/src/world.js` — seeded world data: landmarks, roads, dressing
- `game/src/state.js` — simulation: quests, vehicle, combat, pickups
- `game/src/render.js` — Canvas 2D renderer: terrain, buildings, HUD, map
- `game/src/main.js` — browser shell: input, loop, synth sounds
- `main.ts`, `vendor/makefun-game.ts`, `screenshots/` — make.fun entry

## License

MIT — see `LICENSE`.
