// Emberfall Vale — game state and simulation. Pure module (no DOM), so the
// browser loop, the screenshot tool and the headless tests all drive the
// exact same rules.

import { WORLD, NPCS, QUESTS, COINS, HERBS, BERRIES, ENEMY_SPAWNS, biomeAt } from './world.js';

export function createState() {
  return {
    t: 0,
    mode: 'title', // title | play | map | win
    dayPhase: 0.32, // 0 dawn, 0.5 noon-ish, 0.78 dusk, 1 night
    player: {
      x: 1250, y: 1560, vx: 0, vy: 0, dir: 1, angle: Math.PI / 2,
      walk: 0, moving: false, hp: 6, maxHp: 6, stamina: 100,
      inVehicle: false, swing: 0, hurt: 0,
    },
    vehicle: { x: 1460, y: 1660, angle: -0.4, speed: 0, wheel: 0 },
    npcs: NPCS.map((n) => ({ ...n, phase: Math.random() * 6.28, tx: n.x, ty: n.y, wait: 0 })),
    enemies: ENEMY_SPAWNS.map((s, i) => ({
      x: s.x, y: s.y, homeX: s.x, homeY: s.y, hp: 3, phase: i * 1.7, hurt: 0, alive: true,
    })),
    questIndex: 0,
    questDone: false,
    inventory: [], // 'parcel' | 'star herb' | 'beacon key' | 'dawn charm'
    coins: 0,
    herbs: 0,
    taken: new Set(),
    beaconLit: false,
    dialogue: null, // { name, lines: [..], index }
    toast: null, // { text, until }
    particles: [],
    cam: { x: 1250, y: 1500, zoom: 1 },
    stats: { steps: 0, distance: 0, defeated: 0, startedAt: 0 },
  };
}

export function objective(state) {
  if (state.questDone) return null;
  const q = QUESTS[state.questIndex];
  if (state.questIndex === 2 && state.herbs >= 3) {
    return { x: 1190, y: 1725, label: 'Sage Mira' };
  }
  return q.target;
}

function toast(state, text) {
  state.toast = { text, until: state.t + 4.5 };
}

function burst(state, x, y, color, n = 14, speed = 90) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
    state.particles.push({
      x, y, vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.8),
      vy: Math.sin(a) * speed * (0.4 + Math.random() * 0.8) - 30,
      life: 0.7 + Math.random() * 0.5, maxLife: 1.2, color, size: 2.5 + Math.random() * 3,
    });
  }
}

function say(state, name, lines) {
  state.dialogue = { name, lines, index: 0 };
}

function advanceQuest(state, lines, name) {
  state.questIndex += 1;
  if (state.questIndex >= QUESTS.length) {
    state.questDone = true;
    state.mode = 'win';
  }
  if (lines) say(state, name, lines);
}

// Interaction is context based: nearest NPC / vehicle / brazier / bell wins.
export function nearestInteraction(state) {
  const p = state.player;
  if (p.inVehicle) return { kind: 'exit-vehicle', label: 'E — hop out of the dune cart', x: p.x, y: p.y };
  const options = [];
  for (const npc of state.npcs) {
    const d = Math.hypot(npc.x - p.x, npc.y - p.y);
    if (d < 95) options.push({ kind: 'npc', npc, d, label: `E — talk to ${npc.name}`, x: npc.x, y: npc.y });
  }
  const vd = Math.hypot(state.vehicle.x - p.x, state.vehicle.y - p.y);
  if (vd < 100) options.push({ kind: 'vehicle', d: vd, label: 'E — drive the dune cart', x: state.vehicle.x, y: state.vehicle.y });
  if (state.questIndex === 3 && Math.hypot(1850 - p.x, 560 - p.y) < 130) {
    options.push({ kind: 'beacon', d: Math.hypot(1850 - p.x, 560 - p.y), label: 'E — light the Ember Beacon', x: 1850, y: 560 });
  }
  if (state.questIndex === 4 && Math.hypot(3150 - p.x, 430 - p.y) < 150) {
    options.push({ kind: 'bell', d: Math.hypot(3150 - p.x, 430 - p.y), label: 'E — ring the Dawn Bell', x: 3150, y: 430 });
  }
  const priority = { bell: 0, beacon: 1, vehicle: 2, npc: 3 };
  options.sort((a, b) => (priority[a.kind] - priority[b.kind]) || (a.d - b.d));
  return options[0] || null;
}

export function interact(state) {
  if (state.dialogue) {
    state.dialogue.index += 1;
    if (state.dialogue.index >= state.dialogue.lines.length) state.dialogue = null;
    return 'dialogue';
  }
  const it = nearestInteraction(state);
  if (!it) return null;
  const p = state.player;
  if (it.kind === 'exit-vehicle') {
    p.inVehicle = false;
    p.x = state.vehicle.x + 46; p.y = state.vehicle.y + 20;
    toast(state, 'You hop out. Boots on the road again.');
    return it.kind;
  }
  if (it.kind === 'vehicle') {
    p.inVehicle = true;
    toast(state, 'Dune cart: WASD to drive, Shift for a burst, E to hop out.');
    return it.kind;
  }
  if (it.kind === 'beacon') {
    state.beaconLit = true;
    burst(state, 1850, 520, '#ffb347', 42, 150);
    advanceQuest(state, ['The beacon catches. All the way to Port Saffron, windows answer with light.',
      'One road left: the snow road east, to Starling Observatory.'], 'Ember Beacon');
    return it.kind;
  }
  if (it.kind === 'bell') {
    burst(state, 3150, 380, '#ffe9a8', 60, 190);
    state.inventory.push('dawn charm');
    advanceQuest(state, null, null);
    return it.kind;
  }
  // NPC conversations, quest aware.
  const npc = it.npc;
  const qi = state.questIndex;
  if (npc.id === 'mayor' && qi === 0) {
    state.inventory.push('parcel');
    advanceQuest(state, [
      'Ah, a traveller with road-dust still on their boots. Perfect timing.',
      'Keeper Wren at Saffron Lighthouse needs this parcel before the fog season. Take the dune cart by the inn — the coast road is kind, and the view is better than my speeches.',
      'Follow the gold route on your map. And mind the thorn sprites in Pinewatch, they bite first and apologise never.',
    ], npc.name);
  } else if (npc.id === 'keeper' && qi === 1) {
    state.inventory = state.inventory.filter((i) => i !== 'parcel');
    state.coins += 25;
    advanceQuest(state, [
      'The parcel! Lamp oil, wicks, and — bless the Mayor — pickled plums.',
      'Take 25 coins for the road. One favour more: Sage Mira in Bramblewick needs three star herbs from Pinewatch Forest. They glow, so even I could find them.',
    ], npc.name);
  } else if (npc.id === 'herbalist' && qi === 2 && state.herbs >= 3) {
    state.inventory.push('beacon key');
    state.player.maxHp += 2; state.player.hp = state.player.maxHp;
    advanceQuest(state, [
      'Three star herbs, still humming. You have a gatherer\'s patience.',
      'Drink this. Your heart will thank you. And take the beacon key — Emberfall Castle\'s brazier has been cold for a year. Light it, and the whole vale will see.',
    ], npc.name);
  } else if (npc.id === 'herbalist' && qi === 2) {
    say(state, npc.name, [`Star herbs glow pale gold under the pines. You carry ${state.herbs} of 3. The forest is north-east, past the castle road.`]);
  } else if (npc.id === 'astronomer' && qi === 4) {
    say(state, npc.name, ['You lit the beacon and still climbed my snow road? Then ring the Dawn Bell, traveller. The vale has earned its morning.']);
  } else {
    const lines = {
      mayor: ['Bramblewick runs on bread, gossip and one very reliable cart.'],
      keeper: ['Fog comes in like a cat: silent, then everywhere. The lamp stays lit.'],
      herbalist: ['Everything in the vale is medicine, if you ask it politely.'],
      baker: ['Sourdough at dawn, seed cake at dusk. The road is long; eat first.'],
      fisher: ['Lake Miren gives trout, Port Saffron gives stories. I sell both.'],
      astronomer: ['The stars keep excellent time. People, less so.'],
      merchant: ['Ember Market: if it glitters, I stocked it. If it bites, that was Pell Junior.'],
      miller: ['Wind from the hills, flour for the village. Halloway turns, we eat.'],
    };
    say(state, npc.name, [lines[npc.id] || 'Fine day for the road.']);
  }
  return it.kind;
}

export function update(state, input, dt) {
  state.t += dt;
  state.dayPhase = (state.dayPhase + dt / 240) % 1; // a full day in 4 minutes
  const p = state.player;

  if (state.mode !== 'play') {
    // Title / map / win: world still breathes (NPCs wander, particles drift).
    updateAmbient(state, dt);
    return;
  }

  const ax = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  const ay = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(ax, ay) || 1;

  if (p.inVehicle) {
    const v = state.vehicle;
    const target = (ay !== 0 || ax !== 0) ? (input.sprint ? 560 : 380) : 0;
    v.speed += (target - v.speed) * Math.min(1, dt * 2.2);
    if (ax !== 0 || ay !== 0) {
      const want = Math.atan2(ay, ax);
      let diff = want - v.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      v.angle += diff * Math.min(1, dt * 5);
    }
    const nx = v.x + Math.cos(v.angle) * v.speed * dt;
    const ny = v.y + Math.sin(v.angle) * v.speed * dt;
    if (biomeAt(nx, ny) !== 'sea' && biomeAt(nx, ny) !== 'lake') { v.x = nx; v.y = ny; }
    v.x = Math.max(60, Math.min(WORLD.w - 60, v.x));
    v.y = Math.max(60, Math.min(WORLD.h - 60, v.y));
    v.wheel += v.speed * dt * 0.05;
    p.x = v.x; p.y = v.y; p.angle = v.angle; p.dir = Math.cos(v.angle) >= 0 ? 1 : -1;
    p.moving = v.speed > 20;
    state.stats.distance += v.speed * dt;
    if (v.speed > 260 && Math.random() < 0.5) {
      state.particles.push({
        x: v.x - Math.cos(v.angle) * 40, y: v.y - Math.sin(v.angle) * 40 + 16,
        vx: -Math.cos(v.angle) * 40, vy: -20, life: 0.6, maxLife: 0.6,
        color: 'rgba(216,190,150,0.8)', size: 5 + Math.random() * 6,
      });
    }
  } else {
    const sprinting = input.sprint && p.stamina > 1 && (ax !== 0 || ay !== 0);
    const speed = sprinting ? 330 : 215;
    p.stamina = Math.max(0, Math.min(100, p.stamina + (sprinting ? -26 : 15) * dt));
    p.moving = ax !== 0 || ay !== 0;
    if (p.moving) {
      const nx = p.x + (ax / len) * speed * dt;
      const ny = p.y + (ay / len) * speed * dt;
      if (biomeAt(nx, p.y) !== 'sea' && biomeAt(nx, p.y) !== 'lake') p.x = nx;
      if (biomeAt(p.x, ny) !== 'sea' && biomeAt(p.x, ny) !== 'lake') p.y = ny;
      p.x = Math.max(50, Math.min(WORLD.w - 50, p.x));
      p.y = Math.max(50, Math.min(WORLD.h - 50, p.y));
      p.angle = Math.atan2(ay, ax);
      if (ax !== 0) p.dir = ax > 0 ? 1 : -1;
      p.walk += dt * (sprinting ? 13 : 10);
      state.stats.distance += speed * dt;
      state.stats.steps += dt * 2.2;
    }
  }

  if (input.swing && p.swing <= 0 && !p.inVehicle) p.swing = 0.32;
  if (p.swing > 0) {
    p.swing -= dt;
    for (const e of state.enemies) {
      if (!e.alive || e.hurt > 0) continue;
      if (Math.hypot(e.x - p.x, e.y - p.y) < 105) {
        e.hp -= 1; e.hurt = 0.45;
        burst(state, e.x, e.y - 20, '#9be15d', 10, 110);
        if (e.hp <= 0) {
          e.alive = false; state.stats.defeated += 1; state.coins += 8;
          burst(state, e.x, e.y - 20, '#ffe9a8', 24, 150);
          toast(state, 'Thorn sprite scattered. +8 coins.');
        }
      }
    }
  }
  if (p.hurt > 0) p.hurt -= dt;

  // Enemies: thorn sprites drift home, chase when close, sting on contact.
  for (const e of state.enemies) {
    if (!e.alive) continue;
    if (e.hurt > 0) e.hurt -= dt;
    const d = Math.hypot(p.x - e.x, p.y - e.y);
    const tx = d < 330 ? p.x : e.homeX + Math.cos(state.t * 0.4 + e.phase) * 90;
    const ty = d < 330 ? p.y : e.homeY + Math.sin(state.t * 0.33 + e.phase) * 70;
    const sp = d < 330 ? 128 : 46;
    const dd = Math.hypot(tx - e.x, ty - e.y) || 1;
    e.x += ((tx - e.x) / dd) * sp * dt;
    e.y += ((ty - e.y) / dd) * sp * dt;
    if (d < 52 && p.hurt <= 0 && !p.inVehicle) {
      p.hp -= 1; p.hurt = 1.1;
      burst(state, p.x, p.y - 30, '#e4572e', 12, 120);
      if (p.hp <= 0) {
        p.hp = p.maxHp; p.x = 1250; p.y = 1560;
        toast(state, 'You wake up in Bramblewick, bruised but breathing. The vale is forgiving.');
      } else {
        toast(state, 'A thorn sprite stings you! Space / J to swing your sword.');
      }
    }
  }

  // Pickups.
  const grab = (items, fn) => {
    for (const item of items) {
      if (state.taken.has(item.id)) continue;
      if (Math.hypot(item.x - p.x, item.y - p.y) < 46) { state.taken.add(item.id); fn(item); }
    }
  };
  grab(COINS, (c) => { state.coins += 1; burst(state, c.x, c.y - 10, '#f2c14e', 7, 70); });
  grab(BERRIES, (b) => {
    p.hp = Math.min(p.maxHp, p.hp + 1);
    burst(state, b.x, b.y - 12, '#e86a92', 9, 80);
    toast(state, 'Emberberries. +1 heart.');
  });
  if (state.questIndex === 2) {
    grab(HERBS, (h) => {
      state.herbs += 1;
      if (!state.inventory.includes('star herb')) state.inventory.push('star herb');
      burst(state, h.x, h.y - 14, '#ffe9a8', 18, 110);
      toast(state, state.herbs >= 3 ? 'Three star herbs! Return to Sage Mira in Bramblewick.' : `Star herb gathered (${state.herbs}/3).`);
    });
  }

  updateAmbient(state, dt);

  // Camera eases after the player (or the cart).
  const lookX = p.x + Math.cos(p.angle) * (p.inVehicle ? 130 : 40);
  const lookY = p.y + Math.sin(p.angle) * (p.inVehicle ? 90 : 30);
  state.cam.x += (lookX - state.cam.x) * Math.min(1, dt * 3.2);
  state.cam.y += (lookY - state.cam.y) * Math.min(1, dt * 3.2);
  state.cam.zoom += ((p.inVehicle ? 0.82 : 1) - state.cam.zoom) * Math.min(1, dt * 2);
}

function updateAmbient(state, dt) {
  for (const npc of state.npcs) {
    npc.wait -= dt;
    const d = Math.hypot(npc.tx - npc.x, npc.ty - npc.y);
    if (d < 8 && npc.wait <= 0) {
      npc.tx = npc.home[0] + (Math.random() - 0.5) * 220;
      npc.ty = npc.home[1] + (Math.random() - 0.5) * 160;
      npc.wait = 2 + Math.random() * 4;
    } else if (d >= 8) {
      npc.x += ((npc.tx - npc.x) / d) * 42 * dt;
      npc.y += ((npc.ty - npc.y) / d) * 42 * dt;
      npc.phase += dt * 7;
    }
  }
  state.particles = state.particles.filter((pt) => {
    pt.life -= dt;
    pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 60 * dt;
    return pt.life > 0;
  });
  if (state.toast && state.t > state.toast.until) state.toast = null;
}

// Deterministic scenes for screenshots: same state the browser shows with
// ?shot=<name>, so a screenshot can be re-taken in Chrome and match.
export function makeShotState(name) {
  const s = createState();
  s.mode = 'play';
  s.t = 42;
  const place = (x, y, angle = Math.PI / 2) => {
    s.player.x = x; s.player.y = y; s.player.angle = angle;
    s.player.dir = Math.cos(angle) >= 0 ? 1 : -1;
    s.cam.x = x; s.cam.y = y;
  };
  if (name === 'title') {
    s.mode = 'title';
    s.dayPhase = 0.62; // golden hour over the village
    place(1250, 1560);
    s.cam.x = 1240; s.cam.y = 1460;
  } else if (name === 'village') {
    s.dayPhase = 0.34;
    s.questIndex = 1;
    s.inventory = ['parcel'];
    s.coins = 17;
    place(1310, 1545, -0.5);
    s.player.moving = true; s.player.walk = 2.2;
    s.dialogue = null;
    s.toast = { text: 'Parcel received. The dune cart waits by the inn — follow the gold route.', until: 999 };
  } else if (name === 'road') {
    s.dayPhase = 0.7; // dusk on the coast road
    s.questIndex = 1;
    s.inventory = ['parcel'];
    s.coins = 17;
    s.vehicle.x = 760; s.vehicle.y = 1870; s.vehicle.angle = 2.75; s.vehicle.speed = 420;
    place(760, 1870, 2.75);
    s.player.inVehicle = true;
    s.cam.zoom = 0.82;
    s.toast = { text: 'Coast road to Port Saffron. Keeper Wren and the lighthouse are just ahead.', until: 999 };
  } else if (name === 'map') {
    s.dayPhase = 0.4;
    s.questIndex = 3;
    s.inventory = ['beacon key', 'star herb'];
    s.coins = 58; s.herbs = 3;
    s.beaconLit = false;
    place(1720, 820, -0.9);
    s.mode = 'map';
  } else if (name === 'castle') {
    s.dayPhase = 0.82; // night, beacon lit
    s.questIndex = 4;
    s.inventory = ['beacon key', 'star herb'];
    s.coins = 66; s.herbs = 3;
    s.beaconLit = true;
    place(1850, 760, -Math.PI / 2);
    s.toast = { text: 'The Ember Beacon burns. One road left: east, to the Dawn Bell.', until: 999 };
  }
  // Freeze NPC wander for reproducible frames.
  for (const npc of s.npcs) { npc.x = npc.home[0]; npc.y = npc.home[1]; npc.phase = 1.3; }
  return s;
}
