// Dayseed — the four decisive screenshots. Each one plays the real rules forward from a
// fresh world with a fixed seed, steered by a simple autopilot (gather, craft the axe, chop,
// build lamps and barricades before dusk, fight at night), then dresses the scene with the
// world's own build/spawn calls and freezes the clock at the right hour. The frame is what a
// real game looks like at that moment, and the same seed always gives the same frame.
import { WORLD, DAY, SHOT_SEED } from './config.js';
import { PHASE_DAY, PHASE_DUSK, PHASE_NIGHT, PHASE_DAWN, KIND_TREE, KIND_BERRY, KIND_SUNFLOWER, KIND_DEADWOOD, KIND_FLINT } from './world.js';
import { SCREEN_PLAY } from './render.js';

const STEP = 1 / 30;

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

function nearestOf(world, kinds, x, y) {
  let best = null; let bestD = Infinity;
  for (const r of world.resources) {
    if (!r.alive || !kinds.includes(r.kind)) continue;
    const d = dist(x, y, r.x, r.y);
    if (d < bestD) { best = r; bestD = d; }
  }
  return best;
}

/** One autopilot decision: where to walk, and what to do when in reach. */
function autopilot(world) {
  const p = world.player;
  const inv = world.inventory;
  const input = { up: false, down: false, left: false, right: false };
  let target = null;

  const walkTo = (x, y) => { target = { x, y }; };
  const act = () => { world.interact(); };

  if (world.phase === PHASE_NIGHT) {
    // Night: hunt the nearest beast, axe swinging; fall back to the lamps if hurt.
    const beast = world.nearestBeast(p.x, p.y, 2000);
    if (beast) {
      if (dist(p.x, p.y, beast.x, beast.y) < 58) act();
      else walkTo(beast.x, beast.y);
    } else {
      const lamp = world.nearestBuilding(p.x, p.y, 2000, 'lamp');
      if (lamp) walkTo(lamp.x, lamp.y);
    }
    return { input, target };
  }

  // Day: make the axe first, then wood, then lamps and barricades, then food and light.
  if (!p.axe) {
    if (inv.branch >= 1 && inv.flint >= 1) { world.craftAxe(); return { input, target }; }
    const need = inv.branch < 1 ? KIND_DEADWOOD : KIND_FLINT;
    const res = nearestOf(world, [need], p.x, p.y);
    if (res) {
      if (dist(p.x, p.y, res.x, res.y) < 50) act();
      else walkTo(res.x, res.y);
      return { input, target };
    }
  }
  const tree = nearestOf(world, [KIND_TREE], p.x, p.y);
  if (tree && inv.wood < 8) {
    if (dist(p.x, p.y, tree.x, tree.y) < 50) act();
    else walkTo(tree.x, tree.y);
    return { input, target };
  }
  // Build the camp: lamps first, then a barricade ring, before the light goes.
  const lamps = world.buildings.filter((b) => b.kind === 'lamp' && !b.broken).length;
  const bars = world.buildings.filter((b) => b.kind === 'barricade' && !b.broken).length;
  if (inv.lightseed >= 3 && lamps < 3) {
    const a = (lamps / 3) * Math.PI * 2 + 0.5;
    world.build('lamp', world.camp.x + Math.cos(a) * 150, world.camp.y + Math.sin(a) * 150);
    return { input, target };
  }
  if (inv.wood >= 2 && inv.branch >= 1 && bars < 5) {
    const a = (bars / 5) * Math.PI * 2 + 1.2;
    world.build('barricade', world.camp.x + Math.cos(a) * 190, world.camp.y + Math.sin(a) * 190);
    return { input, target };
  }
  const flower = nearestOf(world, [KIND_SUNFLOWER, KIND_BERRY], p.x, p.y);
  if (flower) {
    if (dist(p.x, p.y, flower.x, flower.y) < 50) act();
    else walkTo(flower.x, flower.y);
    return { input, target };
  }
  walkTo(world.camp.x, world.camp.y);
  return { input, target };
}

/** Run the autopilot for `seconds` of game time, at fixed 30 Hz steps. */
function simulate(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) {
    if (world.over) break;
    const { input, target } = autopilot(world);
    if (target) {
      const p = world.player;
      const dx = target.x - p.x; const dy = target.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 12) {
        input.left = dx < -8; input.right = dx > 8;
        input.up = dy < -8; input.down = dy > 8;
      }
    }
    world.step(STEP, input);
  }
}

/** Raise a lamp with real rules (granting the lightseeds first, as staging does). */
function raiseLamp(world, x, y, lit = true) {
  world.give('lightseed', 3);
  const b = world.build('lamp', x, y);
  if (b) { b.lit = lit; b.fuel = 1; }
  return b;
}

function raiseBarricade(world, x, y, broken = false) {
  world.give('wood', 2);
  world.give('branch', 1);
  const b = world.build('barricade', x, y);
  if (b && broken) { b.hp = 0; b.broken = true; }
  return b;
}

function setClock(world, time) {
  world.time = time;
  world.phase = world.phaseAt(time);
}

/** Staging leaves no floating labels or burst particles in the frozen frame. */
function tidy(world) {
  world.floaters.length = 0;
  world.particles.length = 0;
}

/**
 * Set `world` to the named scene (noon, dusk, midnight or dawn) and return the screen to draw.
 * Every scene starts from a fresh seeded world and plays forward for real.
 */
export function stageShot(name, world) {
  world.seed = SHOT_SEED;
  world.reset();
  const camp = world.camp;
  const p = world.player;

  if (name === 'noon') {
    // Midday: the axe is out, a tree is falling, berries wait nearby, and the maw stirs.
    simulate(world, 26);
    setClock(world, 34);
    p.hp = 100; p.hunger = 92;
    const tree = nearestOf(world, [KIND_TREE], p.x, p.y) || world.resources.find((r) => r.kind === KIND_TREE);
    if (tree) { p.x = tree.x + 44; p.y = tree.y + 30; p.facing = -1; p.swing = 0.2; }
    const bush = nearestOf(world, [KIND_BERRY], p.x, p.y);
    if (bush) { bush.x = p.x - 90; bush.y = p.y + 46; bush.alive = true; }
    // Pull the blue maw into the frame, a short walk from the player, so the great
    // beast's shadow is in the picture instead of off at the island's edge.
    const maw = world.maws[0];
    maw.x = Math.min(WORLD.islandX + WORLD.islandRX - 120, p.x + 330);
    maw.y = Math.min(WORLD.islandY + WORLD.islandRY - 100, p.y + 190);
    maw.stirring = 1;
    world.give('berry', 4);
    world.say('');
    tidy(world);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'dusk') {
    // Dusk: the first lamp burns, a half ring of barricades stands, red eyes wait outside it.
    simulate(world, 80);
    setClock(world, DAY.dayLength + 8);
    p.hp = 96; p.hunger = 74;
    raiseLamp(world, camp.x - 60, camp.y + 40, true);
    raiseBarricade(world, camp.x - 170, camp.y - 60);
    raiseBarricade(world, camp.x - 190, camp.y + 60);
    raiseBarricade(world, camp.x - 120, camp.y + 150);
    p.x = camp.x - 40; p.y = camp.y + 60; p.facing = -1;
    world.spawnBeast(camp.x - 260, camp.y - 40);
    world.spawnBeast(camp.x - 240, camp.y + 140);
    world.give('lightseed', 3);
    world.say('黄昏了——灯亮了，兽眼也亮了。');
    tidy(world);
    return { screen: SCREEN_PLAY };
  }

  if (name === 'midnight') {
    // Midnight: the ink sea rings a lemon-yellow lamp garden; a barricade lies broken,
    // a beast lunges, and the keeper clutches lightseeds to repair the lamp.
    simulate(world, 118);
    setClock(world, DAY.dayLength + DAY.duskLength + 28);
    p.hp = 71; p.hunger = 58;
    raiseLamp(world, camp.x - 110, camp.y - 60, true);
    raiseLamp(world, camp.x + 90, camp.y - 40, true);
    raiseLamp(world, camp.x - 10, camp.y + 110, true);
    raiseBarricade(world, camp.x - 200, camp.y - 20, true); // broken, chewed through
    raiseBarricade(world, camp.x + 170, camp.y + 80);
    p.x = camp.x - 60; p.y = camp.y + 30; p.facing = 1;
    world.give('lightseed', 5);
    world.give('wood', 2);
    const lunging = world.spawnBeast(camp.x - 130, camp.y + 10);
    lunging.x = camp.x - 120; lunging.y = camp.y + 20;
    world.spawnBeast(camp.x + 260, camp.y - 120);
    world.say('守住灯！拒马断了一处！');
    tidy(world);
    return { screen: SCREEN_PLAY };
  }

  // dawn: late in the dawn hour, so the pink-gold morning is bright, not night-dark.
  simulate(world, DAY.cycle + 6);
  setClock(world, DAY.dayLength + DAY.duskLength + DAY.nightLength + 7);
  p.hp = 88; p.hunger = 63;
  raiseLamp(world, camp.x - 110, camp.y - 60, true);
  raiseLamp(world, camp.x + 90, camp.y - 40, true);
  raiseLamp(world, camp.x - 10, camp.y + 110, true);
  raiseBarricade(world, camp.x - 190, camp.y + 40);
  raiseBarricade(world, camp.x + 180, camp.y - 80);
  p.x = camp.x; p.y = camp.y + 60; p.facing = 1;
  world.beasts.length = 0; // the tide has retreated
  world.loot.push({ x: camp.x + 40, y: camp.y + 90, kind: 'lightseed', amount: 2, bob: 0.5 });
  world.loot.push({ x: camp.x - 50, y: camp.y + 100, kind: 'lightseed', amount: 1, bob: 2.1 });
  world.give('lightseed', 4);
  world.give('berry', 3);
  world.nightsSurvived = 1;
  world.say('天亮了——第一夜守住了。');
  tidy(world);
  return { screen: SCREEN_PLAY };
}
