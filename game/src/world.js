// Emberfall Vale — deterministic world data. Pure module: no DOM, no network.
// The whole vale is generated from one seed, so every player (and every
// screenshot) sees the same hand-placed landmarks with seeded dressing.

export const WORLD = { w: 3600, h: 2600 };

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const LANDMARKS = [
  { id: 'harbor',    name: 'Port Saffron',       x: 430,  y: 2050, icon: 'anchor' },
  { id: 'lighthouse',name: 'Saffron Lighthouse', x: 250,  y: 1780, icon: 'lighthouse' },
  { id: 'village',   name: 'Bramblewick',        x: 1250, y: 1500, icon: 'house' },
  { id: 'windmill',  name: 'Halloway Windmill',  x: 820,  y: 620,  icon: 'windmill' },
  { id: 'castle',    name: 'Emberfall Castle',   x: 1850, y: 640,  icon: 'castle' },
  { id: 'forest',    name: 'Pinewatch Forest',   x: 2450, y: 900,  icon: 'pine' },
  { id: 'observatory',name:'Starling Observatory',x: 3150, y: 430, icon: 'telescope' },
  { id: 'lake',      name: 'Lake Miren',         x: 2650, y: 1650, icon: 'wave' },
  { id: 'ruin',      name: 'Sunscar Ruin',       x: 3050, y: 2250, icon: 'ruin' },
  { id: 'market',    name: 'Ember Market',       x: 1500, y: 1780, icon: 'stall' },
];

// Roads are polylines in world space; the quest route reuses them.
export const ROADS = [
  [[430, 2050], [700, 1900], [980, 1680], [1250, 1500]],                    // harbor -> village
  [[1250, 1500], [1080, 1150], [900, 880], [820, 620]],                     // village -> windmill
  [[1250, 1500], [1450, 1180], [1680, 860], [1850, 640]],                   // village -> castle
  [[1850, 640], [2250, 560], [2720, 500], [3150, 430]],                     // castle -> observatory
  [[1250, 1500], [1500, 1780], [1950, 1850], [2380, 1720], [2650, 1650]],   // village -> market -> lake
  [[1500, 1780], [2050, 2050], [2620, 2180], [3050, 2250]],                 // market -> ruin
  [[430, 2050], [330, 1920], [250, 1780]],                                  // harbor -> lighthouse
  [[1850, 640], [2150, 800], [2450, 900], [2650, 1250], [2650, 1650]],      // castle -> forest -> lake
];

export const HOUSES = [
  // Bramblewick
  { x: 1120, y: 1380, w: 150, h: 110, roof: '#b5542f', wall: '#f3e2c2', name: 'Bakery' },
  { x: 1330, y: 1360, w: 170, h: 120, roof: '#7a4a8c', wall: '#f7ead0', name: 'Mayor Hall' },
  { x: 1120, y: 1600, w: 140, h: 105, roof: '#3f7d6b', wall: '#efe0bd', name: 'Herbalist' },
  { x: 1360, y: 1600, w: 150, h: 110, roof: '#c98a2d', wall: '#f5e6c8', name: 'Inn' },
  { x: 1235, y: 1245, w: 120, h: 95,  roof: '#a03d3d', wall: '#f1dfc0', name: 'Smithy' },
  // Port Saffron
  { x: 520, y: 1960, w: 140, h: 105, roof: '#2e6f8e', wall: '#f4e7cb', name: 'Fishmonger' },
  { x: 700, y: 2050, w: 130, h: 100, roof: '#c2603a', wall: '#efe1c4', name: 'Sail Loft' },
  { x: 560, y: 2180, w: 150, h: 110, roof: '#5d7d3a', wall: '#f6ead2', name: 'Tavern' },
  // Ember Market stalls are drawn separately; a couple of cottages:
  { x: 1420, y: 1920, w: 120, h: 95, roof: '#b5542f', wall: '#f3e2c2', name: 'Cottage' },
  { x: 1640, y: 1900, w: 120, h: 95, roof: '#3f7d6b', wall: '#efe0bd', name: 'Cottage' },
  { x: 2520, y: 1480, w: 130, h: 100, roof: '#7a4a8c', wall: '#f7ead0', name: 'Lakeside Hut' },
];

export const NPCS = [
  { id: 'mayor',    name: 'Mayor Bramble', x: 1415, y: 1505, color: '#7a4a8c', hat: '#4a2c5a', home: [1415, 1505] },
  { id: 'keeper',   name: 'Keeper Wren',   x: 330,  y: 1830, color: '#2e6f8e', hat: '#e8b23a', home: [330, 1830] },
  { id: 'herbalist',name: 'Sage Mira',     x: 1190, y: 1725, color: '#3f7d6b', hat: '#2c574a', home: [1190, 1725] },
  { id: 'baker',    name: 'Baker Tomm',    x: 1195, y: 1520, color: '#c98a2d', hat: '#f3e2c2', home: [1195, 1520] },
  { id: 'fisher',   name: 'Fisher Ana',    x: 470,  y: 2130, color: '#c2603a', hat: '#8c3d22', home: [470, 2130] },
  { id: 'astronomer',name:'Dr. Starling',  x: 3080, y: 540,  color: '#33406e', hat: '#e8b23a', home: [3080, 540] },
  { id: 'merchant', name: 'Merchant Pell', x: 1520, y: 1710, color: '#a03d3d', hat: '#5e2222', home: [1520, 1710] },
  { id: 'miller',   name: 'Miller June',   x: 900,  y: 720,  color: '#5d7d3a', hat: '#e8d9a0', home: [900, 720] },
];

export const QUESTS = [
  { title: 'A Parcel for the Light', giver: 'mayor',
    text: 'Talk to Mayor Bramble in Bramblewick.',
    target: { x: 1415, y: 1505, label: 'Mayor Bramble' } },
  { title: 'A Parcel for the Light', giver: 'keeper',
    text: 'Deliver the parcel to Keeper Wren at Saffron Lighthouse. The dune cart by the inn is faster than boots.',
    target: { x: 330, y: 1830, label: 'Saffron Lighthouse' } },
  { title: 'Star Herbs of Pinewatch', giver: 'herbalist',
    text: 'Gather 3 glowing star herbs in Pinewatch Forest, then return to Sage Mira.',
    target: { x: 2450, y: 900, label: 'Pinewatch Forest' } },
  { title: 'Light the Ember Beacon', giver: 'castle',
    text: 'Climb to Emberfall Castle and light the beacon brazier on the north terrace.',
    target: { x: 1850, y: 560, label: 'Emberfall Castle' } },
  { title: 'Ring the Dawn Bell', giver: 'astronomer',
    text: 'Cross the snow road to Starling Observatory and ring the Dawn Bell.',
    target: { x: 3150, y: 430, label: 'Starling Observatory' } },
];

const rng = mulberry32(20261226);

function scatter(count, accept) {
  const out = [];
  let guard = count * 40;
  while (out.length < count && guard-- > 0) {
    const x = 60 + rng() * (WORLD.w - 120);
    const y = 60 + rng() * (WORLD.h - 120);
    const item = accept(x, y);
    if (item) out.push(item);
  }
  return out;
}

function distToRoads(x, y) {
  let best = 1e9;
  for (const road of ROADS) {
    for (let i = 0; i + 1 < road.length; i++) {
      const [ax, ay] = road[i], [bx, by] = road[i + 1];
      const dx = bx - ax, dy = by - ay;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1)));
      const px = ax + t * dx - x, py = ay + t * dy - y;
      best = Math.min(best, Math.hypot(px, py));
    }
  }
  return best;
}

export function biomeAt(x, y) {
  if (x < 300 && y > 1500) return 'sea';
  if (Math.hypot((x - 2650) / 520, (y - 1650) / 330) < 1) return 'lake';
  if (y < 330) return 'snow';
  if (x > 2350 && y > 1850) return 'desert';
  if (x > 2050 && y < 1300) return 'forest';
  if (x < 700 && y < 900) return 'hills';
  return 'meadow';
}

function clearOfLandmarks(x, y, r) {
  return LANDMARKS.every((l) => Math.hypot(l.x - x, l.y - y) > r) &&
    HOUSES.every((h) => Math.abs(h.x + h.w / 2 - x) > h.w / 2 + 40 || Math.abs(h.y + h.h / 2 - y) > h.h / 2 + 40);
}

export const TREES = scatter(900, (x, y) => {
  const b = biomeAt(x, y);
  if (b === 'sea' || b === 'lake' || b === 'desert') return null;
  if (distToRoads(x, y) < 70 || !clearOfLandmarks(x, y, 150)) return null;
  const density = b === 'forest' ? 0.95 : b === 'snow' ? 0.35 : b === 'hills' ? 0.4 : 0.28;
  if (rng() > density) return null;
  return { x, y, s: 0.75 + rng() * 0.8, kind: b === 'forest' || b === 'snow' || rng() < 0.45 ? 'pine' : 'round', tone: rng() };
});

export const ROCKS = scatter(180, (x, y) => {
  const b = biomeAt(x, y);
  if (b === 'sea' || b === 'lake' || distToRoads(x, y) < 55) return null;
  return { x, y, s: 0.5 + rng() * 1.1, tone: rng() };
});

export const FLOWERS = scatter(650, (x, y) => {
  const b = biomeAt(x, y);
  if (b !== 'meadow' && b !== 'hills') return null;
  return { x, y, c: ['#e86a92', '#f2c14e', '#ffffff', '#9b7ede', '#e4572e'][Math.floor(rng() * 5)], s: 0.7 + rng() * 0.7 };
});

export const GRASS = scatter(900, (x, y) => {
  const b = biomeAt(x, y);
  if (b === 'sea' || b === 'lake' || b === 'desert' || b === 'snow') return null;
  return { x, y, s: 0.7 + rng() * 0.9, tone: rng() };
});

export const CACTI = scatter(70, (x, y) => {
  if (biomeAt(x, y) !== 'desert' || distToRoads(x, y) < 60) return null;
  return { x, y, s: 0.7 + rng() * 0.8 };
});

export const LAMPS = [];
for (const road of ROADS) {
  for (let i = 0; i + 1 < road.length; i++) {
    const [ax, ay] = road[i], [bx, by] = road[i + 1];
    const len = Math.hypot(bx - ax, by - ay);
    const steps = Math.floor(len / 330);
    for (let s = 1; s <= steps; s++) {
      const t = s / (steps + 1);
      LAMPS.push({ x: ax + (bx - ax) * t + 46, y: ay + (by - ay) * t - 30 });
    }
  }
}

export const COINS = scatter(46, (x, y) => {
  const b = biomeAt(x, y);
  if (b === 'sea' || b === 'lake') return null;
  return { x, y, id: `coin-${x | 0}-${y | 0}` };
});

export const HERBS = [
  { x: 2320, y: 820, id: 'herb-1' }, { x: 2560, y: 760, id: 'herb-2' },
  { x: 2480, y: 1040, id: 'herb-3' }, { x: 2700, y: 940, id: 'herb-4' },
  { x: 2220, y: 980, id: 'herb-5' },
];

export const BERRIES = scatter(26, (x, y) => {
  const b = biomeAt(x, y);
  if (b === 'sea' || b === 'lake' || b === 'desert' || b === 'snow') return null;
  return { x, y, id: `berry-${x | 0}-${y | 0}` };
});

export const ENEMY_SPAWNS = [
  { x: 2380, y: 880 }, { x: 2620, y: 1020 }, { x: 2900, y: 2100 },
  { x: 2750, y: 2350 }, { x: 1750, y: 950 }, { x: 950, y: 1050 },
];
