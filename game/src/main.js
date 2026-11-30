// Dayseed — the main loop: screens, input, sound cues, and the shot mode.
// The game starts on a title screen; Enter or a click begins the first day.
import { World, EVENT_NIGHT_FELL, EVENT_DAWN_BROKE, EVENT_WON, EVENT_LOST } from './world.js';
import { Renderer, SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER } from './render.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { WORLD, SHOT_SEED } from './config.js';

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sounds = new SoundBank();

const params = new URLSearchParams(location.search);
const shotName = params.get('shot');
const seedParam = Number(params.get('seed') || '0');
const seed = seedParam > 0 ? seedParam : (Math.random() * 0xffffffff) >>> 0;

let world = new World(seed);
let screen = SCREEN_TITLE;
let frozen = false; // shot mode: stage once, then hold the frame still
let last = performance.now();
let buildKind = null; // 'barricade' | 'lamp' | null, armed by Q / T / slot click

if (shotName) {
  const staged = stageShot(shotName, world);
  screen = staged.screen;
  frozen = true;
} else {
  world.say('');
}

function screenToWorld(sx, sy) {
  return { x: sx + renderer.camera.x, y: sy + renderer.camera.y };
}

function mouseWorld() {
  return screenToWorld(input.mouseX, input.mouseY);
}

function tryBuildAt(kind) {
  const m = mouseWorld();
  const built = world.build(kind, m.x, m.y);
  if (built) {
    sounds.build();
    if (kind === 'lamp') sounds.lamp();
    buildKind = null;
  }
  return built;
}

function handleKeys() {
  if (input.consume('enter') || input.consume(' ')) {
    if (screen === SCREEN_TITLE) { screen = SCREEN_PLAY; sounds.ensure(); }
    else if (screen === SCREEN_PLAY) {
      const result = world.interact();
      if (result === 'gathered') sounds.pickup();
      else if (result === 'chopped' || result === 'swung') sounds.chop();
      else if (result === 'relit') sounds.lamp();
    }
  }
  if (input.consume('e') && screen === SCREEN_PLAY) {
    const result = world.interact();
    if (result === 'gathered') sounds.pickup();
    else if (result === 'chopped') sounds.chop();
    else if (result === 'swung') sounds.chop();
    else if (result === 'relit') sounds.lamp();
  }
  if (input.consume('f') && screen === SCREEN_PLAY) {
    if (world.eatBerry()) sounds.eat();
  }
  if (input.consume('c') && screen === SCREEN_PLAY) {
    if (world.craftAxe()) sounds.build();
  }
  if (input.consume('m')) { sounds.muted = !sounds.muted; world.say(sounds.muted ? '已静音。' : '声音已开。'); }
  if (input.consume('r') && screen === SCREEN_OVER) {
    world = new World((Math.random() * 0xffffffff) >>> 0);
    screen = SCREEN_PLAY;
  }
  if (input.consume('q') && screen === SCREEN_PLAY) { buildKind = 'barricade'; tryBuildAt('barricade'); }
  if (input.consume('t') && screen === SCREEN_PLAY) { buildKind = 'lamp'; tryBuildAt('lamp'); }
  for (let i = 1; i <= 5; i += 1) {
    if (input.consume(String(i))) world.selectedSlot = i - 1;
  }
  if (input.consumeClick()) {
    if (screen === SCREEN_TITLE) { screen = SCREEN_PLAY; sounds.ensure(); }
    else if (screen === SCREEN_PLAY) {
      // Clicking builds with the selected material: wood slot raises a barricade,
      // lightseed slot raises a lamp; other slots just look at the spot.
      const kind = world.slotKinds()[world.selectedSlot];
      if (kind === 'wood') tryBuildAt('barricade');
      else if (kind === 'lightseed') tryBuildAt('lamp');
    }
  }
}

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handleKeys();
  let buildGhost = null;
  if (screen === SCREEN_PLAY && !frozen && !world.over) {
    const events = world.step(dt, input);
    if (events & EVENT_NIGHT_FELL) sounds.nightfall();
    if (events & EVENT_DAWN_BROKE) sounds.dawn();
    if (events & EVENT_WON) { sounds.win(); screen = SCREEN_OVER; }
    if (events & EVENT_LOST) { sounds.lose(); screen = SCREEN_OVER; }
    if (world.player.hurt > 0.4) sounds.hurt();
    // A build ghost follows the mouse while a buildable slot is selected.
    const kind = world.slotKinds()[world.selectedSlot];
    if (kind === 'wood' || kind === 'lightseed') {
      const m = mouseWorld();
      buildGhost = { kind: kind === 'wood' ? 'barricade' : 'lamp', x: input.mouseX, y: input.mouseY, worldX: m.x, worldY: m.y };
    }
  }
  if (world.over && screen === SCREEN_PLAY) screen = SCREEN_OVER;
  renderer.draw(world, screen, { buildGhost });
  input.endFrame();
  requestAnimationFrame(frame);
}

// A small handle for local testing and shot verification: read the live state from CDP.
window.__dayseed = {
  get world() { return world; },
  get screen() { return screen; },
  get seed() { return world.seed; },
  version: 'dayseed-1',
  /** Test helpers: jump the clock, grant materials, force a night. */
  debug: {
    setTime(t) { world.time = t; world.phase = world.phaseAt(t); },
    give(kind, n) { world.give(kind, n); },
    start() { screen = SCREEN_PLAY; },
    skipToNight() { world.time = 88; world.phase = world.phaseAt(88); },
    hurt(n) { world.player.hp -= n; },
  },
};

requestAnimationFrame(frame);
