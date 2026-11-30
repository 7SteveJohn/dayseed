// Dayseed — the world: one island, one day-night wheel, and everything living on it.
// Pure rules, no drawing and no sound in here; render.js and audio.js read this state.
import { WORLD, DAY, PLAYER, FOOD, GATHER, CRAFT, BUILD, BEAST } from './config.js';

export const PHASE_DAY = 'day';
export const PHASE_DUSK = 'dusk';
export const PHASE_NIGHT = 'night';
export const PHASE_DAWN = 'dawn';
export const EVENT_NONE = 0;
export const EVENT_NIGHT_FELL = 1;
export const EVENT_DAWN_BROKE = 2;
export const EVENT_WON = 4;
export const EVENT_LOST = 8;

export const KIND_BERRY = 'berry';
export const KIND_DEADWOOD = 'deadwood';
export const KIND_FLINT = 'flint';
export const KIND_SUNFLOWER = 'sunflower';
export const KIND_TREE = 'tree';
export const KIND_RUIN = 'ruin';
export const KIND_MAW = 'maw'; // a blue hole in the salt where a great beast stirs

const SLOT_ORDER = ['berry', 'branch', 'flint', 'wood', 'lightseed'];

/** mulberry32: a small seeded generator, so shot staging is reproducible. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function dist(ax, ay, bx, by) { return Math.hypot(ax - bx, ay - by); }

export class World {
  constructor(seed) {
    this.seed = seed >>> 0;
    this.rng = makeRng(this.seed);
    this.reset();
  }

  reset() {
    this.rng = makeRng(this.seed);
    const r = this.rng;
    this.time = 0; // seconds into the current day cycle
    this.day = 1;
    this.phase = PHASE_DAY;
    this.over = false;
    this.won = false;
    this.nightsSurvived = 0;
    this.beastsRepelled = 0;
    this.message = '';
    this.messageUntil = 0;
    this.clock = 0; // total seconds since the game started (drives idle animation)
    this.camp = { x: WORLD.islandX, y: WORLD.islandY };
    this.player = {
      x: this.camp.x, y: this.camp.y + 60, vx: 0, vy: 0,
      hp: PLAYER.maxHp, hunger: PLAYER.maxHunger,
      axe: false, facing: 1, swing: 0, swingCooldown: 0, hurt: 0, walk: 0,
    };
    this.inventory = { berry: 0, branch: 0, flint: 0, wood: 0, lightseed: 0 };
    this.selectedSlot = 0;
    this.resources = [];
    this.buildings = [];
    this.beasts = [];
    this.maws = [];
    this.loot = []; // sparkles left where a beast fell
    this.particles = [];
    this.floaters = []; // short-lived "+2 berry" labels
    // Scatter the island: berry bushes, deadwood, flint stones, sunflowers, trees, ruins.
    const scatter = (kind, count, minR, maxR) => {
      for (let i = 0; i < count; i += 1) {
        const a = r() * Math.PI * 2;
        const rr = minR + r() * (maxR - minR);
        const x = WORLD.islandX + Math.cos(a) * rr * (WORLD.islandRX / WORLD.islandRY) * 0.9;
        const y = WORLD.islandY + Math.sin(a) * rr * 0.9;
        if (dist(x, y, this.camp.x, this.camp.y) < 120) continue;
        this.resources.push({ kind, x, y, amount: kind === KIND_TREE ? GATHER.treeChops : 1, alive: true, seed: r() });
      }
    };
    scatter(KIND_BERRY, 26, 140, 640);
    scatter(KIND_DEADWOOD, 22, 140, 640);
    scatter(KIND_FLINT, 16, 140, 620);
    scatter(KIND_SUNFLOWER, 20, 140, 620);
    scatter(KIND_TREE, 24, 160, 650);
    scatter(KIND_RUIN, 7, 220, 600);
    // One blue maw, far from camp: the great beast's door. It never moves.
    const ma = r() * Math.PI * 2;
    this.maws.push({ kind: KIND_MAW, x: WORLD.islandX + Math.cos(ma) * 560, y: WORLD.islandY + Math.sin(ma) * 430, radius: 64, stirring: 0 });
    this.spawnedThisNight = 0;
    this.nightSpawnTimer = 0;
  }

  // ---- clock and light -------------------------------------------------
  phaseAt(t) {
    if (t < DAY.dayLength) return PHASE_DAY;
    if (t < DAY.dayLength + DAY.duskLength) return PHASE_DUSK;
    if (t < DAY.dayLength + DAY.duskLength + DAY.nightLength) return PHASE_NIGHT;
    return PHASE_DAWN;
  }

  /** 1 at noon, ~0.5 at dusk, ~0.1 at midnight, rising again at dawn. */
  lightLevel() {
    const t = this.time;
    if (t < DAY.dayLength) return 1 - 0.15 * Math.sin((t / DAY.dayLength) * Math.PI);
    if (t < DAY.dayLength + DAY.duskLength) return 0.85 - 0.55 * ((t - DAY.dayLength) / DAY.duskLength);
    if (t < DAY.dayLength + DAY.duskLength + DAY.nightLength) return 0.12;
    return 0.12 + 0.7 * ((t - DAY.dayLength - DAY.duskLength - DAY.nightLength) / DAY.dawnLength);
  }

  say(text, seconds = 3) {
    this.message = text;
    this.messageUntil = this.clock + seconds;
  }

  burst(x, y, color, n = 10, speed = 90) {
    for (let i = 0; i < n; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const v = speed * (0.4 + this.rng() * 0.8);
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 0.5 + this.rng() * 0.4, max: 0.9, color, size: 2 + this.rng() * 3 });
    }
  }

  float(x, y, text, color = '#fff') {
    this.floaters.push({ x, y, text, color, life: 1.2 });
  }

  // ---- inventory -------------------------------------------------------
  give(kind, n) {
    this.inventory[kind] = (this.inventory[kind] || 0) + n;
  }

  slotKinds() { return SLOT_ORDER; }

  // ---- gathering, crafting, building ------------------------------------
  nearestResource(x, y, range) {
    let best = null; let bestD = range;
    for (const res of this.resources) {
      if (!res.alive) continue;
      const d = dist(x, y, res.x, res.y);
      if (d < bestD) { best = res; bestD = d; }
    }
    return best;
  }

  nearestBeast(x, y, range) {
    let best = null; let bestD = range;
    for (const b of this.beasts) {
      const d = dist(x, y, b.x, b.y);
      if (d < bestD) { best = b; bestD = d; }
    }
    return best;
  }

  nearestBuilding(x, y, range, kind = null) {
    let best = null; let bestD = range;
    for (const b of this.buildings) {
      if (kind && b.kind !== kind) continue;
      const d = dist(x, y, b.x, b.y);
      if (d < bestD) { best = b; bestD = d; }
    }
    return best;
  }

  onIsland(x, y) {
    const dx = (x - WORLD.islandX) / WORLD.islandRX;
    const dy = (y - WORLD.islandY) / WORLD.islandRY;
    return dx * dx + dy * dy <= 1;
  }

  /** The E key: swing the axe at a beast, chop a tree, gather, or refuel a lamp. */
  interact() {
    const p = this.player;
    if (p.swingCooldown > 0 || this.over) return 'busy';
    const beast = this.nearestBeast(p.x, p.y, PLAYER.swingRange);
    if (beast) {
      p.swing = 0.22; p.swingCooldown = PLAYER.swingCooldown;
      beast.hp -= this.player.axe ? PLAYER.axeDamage : 4;
      this.burst(beast.x, beast.y, '#3a3350', 8, 70);
      if (beast.hp <= 0) this.killBeast(beast);
      return 'swung';
    }
    const lamp = this.nearestBuilding(p.x, p.y, PLAYER.gatherRange, 'lamp');
    if (lamp && !lamp.lit && this.inventory.lightseed >= CRAFT.lampRefuelLightseed) {
      this.inventory.lightseed -= CRAFT.lampRefuelLightseed;
      lamp.fuel = BUILD.lampFuelPerNight; lamp.lit = true;
      this.burst(lamp.x, lamp.y - 20, '#ffe066', 14, 80);
      this.float(lamp.x, lamp.y - 44, '灯亮了', '#ffe066');
      this.say('灯柱重新点亮了。');
      return 'relit';
    }
    const res = this.nearestResource(p.x, p.y, PLAYER.gatherRange);
    if (!res) return 'nothing';
    if (res.kind === KIND_TREE) {
      if (!p.axe) { this.say('要先做一把斧头：1 根枯枝 + 1 块燧石，按 C。'); return 'need-axe'; }
      p.swing = 0.22; p.swingCooldown = PLAYER.swingCooldown;
      res.amount -= 1;
      this.burst(res.x, res.y - 30, '#e9c96e', 10, 110);
      if (res.amount <= 0) {
        res.alive = false;
        this.give('wood', GATHER.treeWoodYield);
        this.float(res.x, res.y - 60, `+${GATHER.treeWoodYield} 木材`, '#e9c96e');
        this.say('砍倒了一棵树。');
      }
      return 'chopped';
    }
    res.alive = false;
    if (res.kind === KIND_BERRY) { this.give('berry', GATHER.berryBushYield); this.float(res.x, res.y - 30, `+${GATHER.berryBushYield} 浆果`, '#ff7d92'); }
    if (res.kind === KIND_DEADWOOD) { this.give('branch', GATHER.deadwoodYield); this.float(res.x, res.y - 30, `+${GATHER.deadwoodYield} 枯枝`, '#c9a06a'); }
    if (res.kind === KIND_FLINT) { this.give('flint', GATHER.flintYield); this.float(res.x, res.y - 30, `+${GATHER.flintYield} 燧石`, '#cfd3da'); }
    if (res.kind === KIND_SUNFLOWER) { this.give('lightseed', GATHER.sunflowerYield); this.float(res.x, res.y - 30, `+${GATHER.sunflowerYield} 光籽`, '#ffe066'); }
    this.burst(res.x, res.y - 10, '#ffffff', 6, 50);
    return 'gathered';
  }

  craftAxe() {
    const p = this.player;
    if (p.axe) { this.say('斧头已经在手里了。'); return false; }
    if (this.inventory.branch < CRAFT.axeBranch || this.inventory.flint < CRAFT.axeFlint) {
      this.say('做斧头要 1 根枯枝 + 1 块燧石。');
      return false;
    }
    this.inventory.branch -= CRAFT.axeBranch;
    this.inventory.flint -= CRAFT.axeFlint;
    p.axe = true;
    this.burst(p.x, p.y - 10, '#ffe066', 16, 90);
    this.say('斧头做好了——可以砍树了。');
    return true;
  }

  eatBerry() {
    if (this.inventory.berry <= 0) { this.say('没有浆果了。'); return false; }
    if (this.player.hunger >= PLAYER.maxHunger) { this.say('已经吃饱了。'); return false; }
    this.inventory.berry -= 1;
    this.player.hunger = Math.min(PLAYER.maxHunger, this.player.hunger + FOOD.berryHunger);
    this.float(this.player.x, this.player.y - 34, `+${FOOD.berryHunger} 饥饿`, '#ff7d92');
    return true;
  }

  canBuild(kind, x, y) {
    if (!this.onIsland(x, y)) return '太远了，建在盐岛上。';
    if (dist(x, y, this.camp.x, this.camp.y) > BUILD.maxFromCamp) return '离营地太远了。';
    for (const b of this.buildings) {
      if (dist(x, y, b.x, b.y) < BUILD.minSpacing) return '离已有的建筑太近了。';
    }
    if (this.nearestResource(x, y, 46)) return '这里有东西挡着。';
    if (kind === 'barricade' && (this.inventory.wood < CRAFT.barricadeWood || this.inventory.branch < CRAFT.barricadeBranch)) return '拒马要 2 木材 + 1 枯枝。';
    if (kind === 'lamp' && this.inventory.lightseed < CRAFT.lampLightseed) return '灯柱要 3 光籽。';
    return null;
  }

  /** Spend the materials and raise the building. Returns the building or null. */
  build(kind, x, y) {
    const why = this.canBuild(kind, x, y);
    if (why) { this.say(why); return null; }
    if (kind === 'barricade') {
      this.inventory.wood -= CRAFT.barricadeWood;
      this.inventory.branch -= CRAFT.barricadeBranch;
      const b = { kind, x, y, hp: BUILD.barricadeHp, maxHp: BUILD.barricadeHp, lit: false, fuel: 0, broken: false };
      this.buildings.push(b);
      this.burst(x, y - 10, '#c9a06a', 12, 80);
      return b;
    }
    this.inventory.lightseed -= CRAFT.lampLightseed;
    const b = { kind, x, y, hp: BUILD.lampHp, maxHp: BUILD.lampHp, lit: this.phase !== PHASE_NIGHT, fuel: BUILD.lampFuelPerNight, broken: false };
    this.buildings.push(b);
    this.burst(x, y - 24, '#ffe066', 16, 90);
    this.float(x, y - 52, '灯柱立起来了', '#ffe066');
    return b;
  }

  // ---- beasts ------------------------------------------------------------
  spawnBeast(x, y, big = false) {
    const b = {
      x, y, hp: big ? BEAST.baseHp * 3 : BEAST.baseHp, maxHp: big ? BEAST.baseHp * 3 : BEAST.baseHp,
      speed: BEAST.baseSpeed + BEAST.speedPerNight * this.day, attackCooldown: 0,
      target: 'player', tx: this.player.x, ty: this.player.y, big, wobble: this.rng() * Math.PI * 2,
    };
    this.beasts.push(b);
    return b;
  }

  spawnNightBeast() {
    // Beasts crawl out of the ink at the island rim, or out of the blue maw.
    const fromMaw = this.rng() < 0.3;
    let x; let y;
    if (fromMaw) {
      const m = this.maws[0];
      x = m.x + (this.rng() - 0.5) * 60;
      y = m.y + (this.rng() - 0.5) * 60;
      m.stirring = 1;
    } else {
      const a = this.rng() * Math.PI * 2;
      x = WORLD.islandX + Math.cos(a) * WORLD.islandRX * 0.92;
      y = WORLD.islandY + Math.sin(a) * WORLD.islandRY * 0.92;
    }
    this.spawnBeast(x, y);
    this.spawnedThisNight += 1;
  }

  killBeast(beast) {
    this.beasts.splice(this.beasts.indexOf(beast), 1);
    this.beastsRepelled += 1;
    this.burst(beast.x, beast.y, '#171423', 18, 130);
    this.burst(beast.x, beast.y, '#ffe066', 8, 80);
    this.loot.push({ x: beast.x, y: beast.y, kind: 'lightseed', amount: 1, bob: this.rng() * Math.PI * 2 });
    this.float(beast.x, beast.y - 24, '兽退了，掉了一颗光籽', '#ffe066');
  }

  // ---- the main step ------------------------------------------------------
  step(dt, input) {
    if (this.over) return EVENT_NONE;
    this.clock += dt;
    const prevPhase = this.phase;
    this.time += dt;
    if (this.time >= DAY.cycle) {
      this.time -= DAY.cycle;
      this.day += 1;
    }
    this.phase = this.phaseAt(this.time);
    let events = EVENT_NONE;

    if (prevPhase !== this.phase) {
      if (this.phase === PHASE_NIGHT) {
        events |= EVENT_NIGHT_FELL;
        this.spawnedThisNight = 0;
        this.nightSpawnTimer = 0;
        // Lamps burn one lightseed of fuel each night; an empty lamp goes dark.
        for (const b of this.buildings) {
          if (b.kind !== 'lamp') continue;
          b.fuel -= BUILD.lampFuelPerNight;
          b.lit = b.fuel > 0;
        }
        this.say(`第 ${this.day} 夜——墨兽来了，守住灯！`);
      }
      if (this.phase === PHASE_DAWN) {
        events |= EVENT_DAWN_BROKE;
        this.nightsSurvived += 1;
        // Dawn regrows what was gathered and repairs nothing: a new day, a fresh island.
        for (const res of this.resources) { res.alive = true; if (res.kind === KIND_TREE) res.amount = GATHER.treeChops; }
        if (this.nightsSurvived >= DAY.nightsToWin) {
          this.over = true; this.won = true;
          return events | EVENT_WON;
        }
        this.say(`天亮了。你活过了第 ${this.nightsSurvived} 夜。`);
      }
    }

    // Hunger always falls; an empty belly eats health instead.
    const p = this.player;
    p.hunger = Math.max(0, p.hunger - PLAYER.hungerDrainPerSec * dt);
    if (p.hunger <= 0) p.hp -= PLAYER.starveDamagePerSec * dt;

    // Movement: WASD or arrows, clamped to the island.
    let mx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
    let my = (input.down ? 1 : 0) - (input.up ? 1 : 0);
    const len = Math.hypot(mx, my);
    if (len > 0) { mx /= len; my /= len; }
    const nx = p.x + mx * PLAYER.speed * dt;
    const ny = p.y + my * PLAYER.speed * dt;
    if (this.onIsland(nx, p.y)) p.x = nx;
    if (this.onIsland(p.x, ny)) p.y = ny;
    if (mx !== 0) p.facing = mx > 0 ? 1 : -1;
    p.walk += len * dt * 10;
    p.swing = Math.max(0, p.swing - dt);
    p.swingCooldown = Math.max(0, p.swingCooldown - dt);
    p.hurt = Math.max(0, p.hurt - dt);

    // Pick up loot by walking over it.
    for (let i = this.loot.length - 1; i >= 0; i -= 1) {
      const l = this.loot[i];
      if (dist(p.x, p.y, l.x, l.y) < 34) {
        this.give(l.kind, l.amount);
        this.float(l.x, l.y - 20, `+${l.amount} 光籽`, '#ffe066');
        this.loot.splice(i, 1);
      }
    }

    // Night: more beasts crawl in over the first half of the night.
    if (this.phase === PHASE_NIGHT) {
      const want = BEAST.spawnPerNight(this.day);
      this.nightSpawnTimer += dt;
      if (this.spawnedThisNight < want && this.nightSpawnTimer > 4) {
        this.nightSpawnTimer = 0;
        this.spawnNightBeast();
      }
    }

    // Beasts: chase the player, chew the nearest building in the way, slow in lamplight.
    for (const b of [...this.beasts]) {
      b.attackCooldown = Math.max(0, b.attackCooldown - dt);
      b.wobble += dt * 3;
      // Pick a target: the closest lit lamp or barricade within reach, else the player.
      let tx = p.x; let ty = p.y; let targetBuilding = null;
      for (const bd of this.buildings) {
        if (bd.broken) continue;
        if (dist(b.x, b.y, bd.x, bd.y) < 90 && dist(b.x, b.y, bd.x, bd.y) < dist(b.x, b.y, p.x, p.y) + 40) {
          targetBuilding = bd; tx = bd.x; ty = bd.y;
          break;
        }
      }
      let speed = b.speed;
      for (const bd of this.buildings) {
        if (bd.kind === 'lamp' && bd.lit && !bd.broken && dist(b.x, b.y, bd.x, bd.y) < BUILD.lampLightRadius) {
          speed *= BEAST.lightSlow;
          break;
        }
      }
      const d = dist(b.x, b.y, tx, ty);
      const reach = targetBuilding ? 40 : BEAST.attackRange;
      if (d > reach) {
        b.x += ((tx - b.x) / d) * speed * dt;
        b.y += ((ty - b.y) / d) * speed * dt;
      } else if (b.attackCooldown <= 0) {
        b.attackCooldown = BEAST.attackCooldown;
        if (targetBuilding) {
          targetBuilding.hp -= BEAST.chewDamage;
          this.burst(targetBuilding.x, targetBuilding.y - 10, '#8a5a2b', 6, 60);
          if (targetBuilding.hp <= 0) {
            targetBuilding.broken = true;
            this.burst(targetBuilding.x, targetBuilding.y, '#3a3350', 16, 120);
            this.say(targetBuilding.kind === 'lamp' ? '一根灯柱被啃倒了！' : '一处拒马被啃断了！');
          }
        } else {
          p.hp -= BEAST.attackDamage;
          p.hurt = 0.5;
          this.burst(p.x, p.y, '#e4574a', 10, 90);
          this.say('墨兽咬了你一口！');
        }
      }
    }

    // Particles and floaters fade.
    for (let i = this.particles.length - 1; i >= 0; i -= 1) {
      const pt = this.particles[i];
      pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.life -= dt;
      if (pt.life <= 0) this.particles.splice(i, 1);
    }
    for (let i = this.floaters.length - 1; i >= 0; i -= 1) {
      const f = this.floaters[i];
      f.y -= 24 * dt; f.life -= dt;
      if (f.life <= 0) this.floaters.splice(i, 1);
    }
    for (const m of this.maws) m.stirring = Math.max(0, m.stirring - dt * 0.2);

    if (p.hp <= 0) {
      p.hp = 0;
      this.over = true; this.won = false;
      return events | EVENT_LOST;
    }
    return events;
  }
}
