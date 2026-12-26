// Headless playthrough test: drives the real state machine through the
// whole quest chain, the vehicle, combat and pickups. Run: node tools/test.mjs
import { createState, update, interact, objective, makeShotState } from '../game/src/state.js';
import { LANDMARKS, QUESTS, TREES, HOUSES } from '../game/src/world.js';

let passed = 0, failed = 0;
function check(name, cond, detail = '') {
  if (cond) { passed++; console.log(`PASS ${name}`); }
  else { failed++; console.log(`FAIL ${name} ${detail}`); }
}
const idle = { left: false, right: false, up: false, down: false, sprint: false, swing: false };
function step(state, input, seconds) {
  const dt = 1 / 60;
  for (let t = 0; t < seconds; t += dt) update(state, input, dt);
}
function teleport(state, x, y) {
  state.player.x = x; state.player.y = y;
  state.cam.x = x; state.cam.y = y;
}
function snapNpcs(state) {
  for (const n of state.npcs) { n.x = n.home[0]; n.y = n.home[1]; n.tx = n.x; n.ty = n.y; n.wait = 9999; }
}
function talkThrough(state) {
  let guard = 0;
  while (state.dialogue && guard++ < 12) interact(state);
}

const s = createState();
s.mode = 'play';
check('world has 10 landmarks', LANDMARKS.length === 10);
check('world is dressed (trees/houses)', TREES.length > 300 && HOUSES.length >= 10, `trees=${TREES.length}`);
check('quest chain has 5 quests', QUESTS.length === 5);
check('objective starts at Mayor Bramble', objective(s).label === 'Mayor Bramble');

// Walking.
const x0 = s.player.x;
step(s, { ...idle, right: true }, 1);
check('player walks east', s.player.x > x0 + 150, `x ${x0} -> ${s.player.x}`);
check('camera follows', Math.abs(s.cam.x - s.player.x) < 120);

// Quest 1: mayor gives parcel.
snapNpcs(s); teleport(s, 1415, 1545);
check('interact with mayor', interact(s) === 'npc');
talkThrough(s);
check('parcel received, quest advanced', s.inventory.includes('parcel') && s.questIndex === 1);
check('objective is the lighthouse', objective(s).label === 'Saffron Lighthouse');

// Vehicle: enter, drive west, exit.
snapNpcs(s); teleport(s, s.vehicle.x - 55, s.vehicle.y + 10);
check('enter dune cart', interact(s) === 'vehicle' && s.player.inVehicle);
const vx0 = s.vehicle.x;
step(s, { ...idle, left: true, sprint: true }, 2);
check('cart drives faster than walking', vx0 - s.vehicle.x > 500, `dx=${Math.round(vx0 - s.vehicle.x)}`);
check('exit cart', interact(s) === 'exit-vehicle' && !s.player.inVehicle);

// Quest 2: deliver parcel.
snapNpcs(s); teleport(s, 350, 1860);
interact(s); talkThrough(s);
check('parcel delivered, coins paid', !s.inventory.includes('parcel') && s.coins >= 25 && s.questIndex === 2);

// Quest 3: gather 3 star herbs in Pinewatch.
for (const [hx, hy] of [[2320, 820], [2560, 760], [2480, 1040]]) {
  teleport(s, hx, hy);
  step(s, idle, 0.1);
}
check('3 star herbs gathered', s.herbs === 3, `herbs=${s.herbs}`);
check('objective returns to Sage Mira', objective(s).label === 'Sage Mira');
snapNpcs(s); teleport(s, 1190, 1765);
interact(s); talkThrough(s);
check('beacon key received, hearts up', s.inventory.includes('beacon key') && s.player.maxHp === 8 && s.questIndex === 3);

// Combat: thorn sprite takes 3 swings.
const enemy = s.enemies[0];
enemy.x = enemy.homeX; enemy.y = enemy.homeY; s.player.hp = s.player.maxHp; s.player.hurt = 0;
teleport(s, enemy.x + 60, enemy.y);
for (let i = 0; i < 3; i++) {
  s.player.swing = 0; enemy.hurt = 0;
  step(s, { ...idle, swing: true }, 0.1);
  step(s, idle, 0.5);
}
check('thorn sprite defeated by sword', !enemy.alive && s.stats.defeated === 1, `hp=${enemy.hp} player=(${Math.round(s.player.x)},${Math.round(s.player.y)}) enemy=(${Math.round(enemy.x)},${Math.round(enemy.y)})`);

// Quest 4: light the beacon.
teleport(s, 1850, 640);
check('light beacon', interact(s) === 'beacon' && s.beaconLit);
talkThrough(s);
check('quest advanced to Dawn Bell', s.questIndex === 4 && objective(s).label === 'Starling Observatory');

// Quest 5: ring the bell -> win.
snapNpcs(s); teleport(s, 3120, 500);
check('ring dawn bell', interact(s) === 'bell');
check('game won', s.questDone && s.mode === 'win' && s.inventory.includes('dawn charm'));

// Water blocks walking (sea west of Port Saffron).
const s2 = createState(); s2.mode = 'play';
teleport(s2, 420, 2050);
step(s2, { ...idle, left: true }, 2);
check('sea blocks the player', s2.player.x > 250, `x=${Math.round(s2.player.x)}`);

// Shot states are deterministic and complete.
for (const name of ['title', 'village', 'road', 'map', 'castle']) {
  const a = makeShotState(name), b = makeShotState(name);
  check(`shot state ${name}`, a.player.x === b.player.x && a.mode === b.mode);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
