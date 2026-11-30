// Dayseed — papercut rendering: flat paper shapes, thick ink outlines, layered shadows.
// Everything on screen is drawn from the world state; nothing is a pre-baked picture.
import { WORLD, DAY, PLAYER, BEAST, BUILD, COLORS } from './config.js';
import { PHASE_DAY, PHASE_DUSK, PHASE_NIGHT, PHASE_DAWN, KIND_BERRY, KIND_DEADWOOD, KIND_FLINT, KIND_SUNFLOWER, KIND_TREE, KIND_RUIN, KIND_MAW } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

const VIEW_W = 1280;
const VIEW_H = 720;
const SLOT_NAMES = ['浆果', '枯枝', '燧石', '木材', '光籽'];
const SLOT_KEYS = ['berry', 'branch', 'flint', 'wood', 'lightseed'];

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function lerp(a, b, t) { return a + (b - a) * t; }
function mixColor(c1, c2, t) {
  const p = (c) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];
  const a = p(c1); const b = p(c2);
  return `rgb(${Math.round(lerp(a[0], b[0], t))},${Math.round(lerp(a[1], b[1], t))},${Math.round(lerp(a[2], b[2], t))})`;
}

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.dark = document.createElement('canvas');
    this.dark.width = VIEW_W;
    this.dark.height = VIEW_H;
    this.camera = { x: WORLD.islandX, y: WORLD.islandY };
  }

  skyColor(world) {
    const t = world.time;
    if (t < DAY.dayLength) return COLORS.skyDay;
    if (t < DAY.dayLength + DAY.duskLength) return mixColor(COLORS.skyDusk, '#7a4a8f', (t - DAY.dayLength) / DAY.duskLength);
    if (t < DAY.dayLength + DAY.duskLength + DAY.nightLength) return COLORS.skyNight;
    return mixColor(COLORS.skyNight, COLORS.skyDawn, (t - DAY.dayLength - DAY.duskLength - DAY.nightLength) / DAY.dawnLength);
  }

  draw(world, screen, opts = {}) {
    const ctx = this.ctx;
    const p = world.player;
    // Camera follows the player, clamped so it never shows past the world edge.
    const tx = clamp(p.x - VIEW_W / 2, 0, WORLD.width - VIEW_W);
    const ty = clamp(p.y - VIEW_H / 2, 0, WORLD.height - VIEW_H);
    this.camera.x = tx; this.camera.y = ty;
    const camX = tx; const camY = ty;

    // Sky and ink sea.
    ctx.fillStyle = this.skyColor(world);
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = COLORS.inkSea;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    // Ink-sea ripples, drifting with the clock.
    ctx.strokeStyle = 'rgba(70,60,110,0.5)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 14; i += 1) {
      const a = (i / 14) * Math.PI * 2;
      const rx = WORLD.islandX + Math.cos(a) * (WORLD.islandRX + 70 + ((i * 37) % 60));
      const ry = WORLD.islandY + Math.sin(a) * (WORLD.islandRY + 55 + ((i * 53) % 50));
      ctx.beginPath();
      ctx.ellipse(rx - camX, ry - camY, 60 + ((i * 29) % 40), 14, a, 0, Math.PI * 2);
      ctx.stroke();
    }

    // The golden salt island, a paper cutout with a soft shadow.
    ctx.save();
    ctx.translate(-camX + 6, -camY + 8);
    ctx.fillStyle = 'rgba(20,16,35,0.35)';
    ctx.beginPath(); ctx.ellipse(WORLD.islandX, WORLD.islandY, WORLD.islandRX, WORLD.islandRY, 0, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
    ctx.fillStyle = COLORS.sand;
    ctx.beginPath(); ctx.ellipse(WORLD.islandX - camX, WORLD.islandY - camY, WORLD.islandRX, WORLD.islandRY, 0, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = COLORS.sandDark;
    ctx.lineWidth = 4;
    ctx.stroke();
    // Salt speckles and darker sand patches, placed by a fixed pattern.
    ctx.fillStyle = 'rgba(217,180,92,0.5)';
    for (let i = 0; i < 90; i += 1) {
      const a = (i * 2.39996) % (Math.PI * 2);
      const rr = ((i * 7919) % 1000) / 1000;
      const x = WORLD.islandX + Math.cos(a) * rr * WORLD.islandRX * 0.95;
      const y = WORLD.islandY + Math.sin(a) * rr * WORLD.islandRY * 0.95;
      ctx.beginPath(); ctx.ellipse(x - camX, y - camY, 14 + (i % 5) * 6, 8 + (i % 3) * 4, a, 0, Math.PI * 2); ctx.fill();
    }

    const toScreen = (x, y) => [x - camX, y - camY];

    // The camp fire: a small stone ring at the island's heart.
    const [cx, cy] = toScreen(world.camp.x, world.camp.y);
    ctx.fillStyle = '#8a8f98';
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      ctx.beginPath(); ctx.arc(cx + Math.cos(a) * 20, cy + Math.sin(a) * 20, 6, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#3a2a1a';
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = world.phase === PHASE_NIGHT ? '#ff9d3c' : '#c96a2a';
    ctx.beginPath(); ctx.arc(cx, cy - 4, 7 + Math.sin(world.clock * 6) * 1.5, 0, Math.PI * 2); ctx.fill();

    // Maws: blue holes where the great beast stirs.
    for (const m of world.maws) {
      const [x, y] = toScreen(m.x, m.y);
      ctx.fillStyle = '#1d4e89';
      ctx.beginPath(); ctx.ellipse(x, y, m.radius, m.radius * 0.62, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#0e2a4d';
      ctx.beginPath(); ctx.ellipse(x, y + 6, m.radius * 0.7, m.radius * 0.4, 0, 0, Math.PI * 2); ctx.fill();
      // A black shadow shouldering out of the hole when it stirs.
      const stir = m.stirring;
      if (stir > 0.02) {
        ctx.fillStyle = '#171423';
        ctx.beginPath();
        ctx.ellipse(x, y - 18 * stir, m.radius * 0.55 * stir, m.radius * 0.5 * stir, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e4574a';
        ctx.beginPath(); ctx.arc(x - 10 * stir, y - 22 * stir, 3, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(x + 10 * stir, y - 22 * stir, 3, 0, Math.PI * 2); ctx.fill();
      }
      ctx.strokeStyle = '#7fb3e0';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.ellipse(x, y, m.radius, m.radius * 0.62, 0, 0, Math.PI * 2); ctx.stroke();
    }

    // Resources, drawn as paper cutouts with an ink edge.
    for (const res of world.resources) {
      if (!res.alive) continue;
      const [x, y] = toScreen(res.x, res.y);
      if (x < -80 || x > VIEW_W + 80 || y < -80 || y > VIEW_H + 80) continue;
      this.drawResource(ctx, res, x, y, world.clock);
    }

    // Buildings.
    for (const b of world.buildings) {
      const [x, y] = toScreen(b.x, b.y);
      if (b.kind === 'barricade') this.drawBarricade(ctx, x, y, b);
      else this.drawLamp(ctx, x, y, b, world.clock);
    }

    // Loot sparkles where a beast fell, big enough to read at a glance.
    for (const l of world.loot) {
      const [x, y] = toScreen(l.x, l.y + Math.sin(world.clock * 3 + l.bob) * 3);
      const g = ctx.createRadialGradient(x, y, 2, x, y, 18);
      g.addColorStop(0, 'rgba(255,224,102,0.7)');
      g.addColorStop(1, 'rgba(255,224,102,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, 18, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.lamp;
      ctx.save();
      ctx.translate(x, y);
      ctx.rotate(Math.PI / 4);
      ctx.fillRect(-8, -8, 16, 16);
      ctx.restore();
      ctx.fillStyle = COLORS.lampCore;
      ctx.fillRect(x - 3, y - 3, 6, 6);
    }

    // Beasts: ink blobs with red eyes and dripping edges.
    for (const b of world.beasts) {
      const [x, y] = toScreen(b.x, b.y);
      const wob = Math.sin(b.wobble) * 3;
      const s = b.big ? 1.8 : 1;
      ctx.fillStyle = '#171423';
      ctx.beginPath();
      ctx.ellipse(x, y, 26 * s, 20 * s + wob, 0, 0, Math.PI * 2);
      ctx.fill();
      // Drips.
      for (let i = 0; i < 3; i += 1) {
        ctx.beginPath();
        ctx.ellipse(x - 16 * s + i * 16 * s, y + 16 * s + Math.sin(b.wobble + i) * 2, 5 * s, 8 * s, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      // Claws reaching forward.
      ctx.strokeStyle = '#171423';
      ctx.lineWidth = 4 * s;
      const dirx = Math.sign(world.player.x - b.x) || 1;
      ctx.beginPath();
      ctx.moveTo(x + dirx * 20 * s, y - 6);
      ctx.lineTo(x + dirx * 34 * s, y - 12);
      ctx.moveTo(x + dirx * 20 * s, y + 4);
      ctx.lineTo(x + dirx * 34 * s, y + 2);
      ctx.stroke();
      // Red eyes.
      ctx.fillStyle = '#ff2e3e';
      ctx.beginPath(); ctx.arc(x - 8 * s + dirx * 4, y - 6, 3.4 * s, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(x + 8 * s + dirx * 4, y - 6, 3.4 * s, 0, Math.PI * 2); ctx.fill();
      // Health ticks.
      if (b.hp < b.maxHp) {
        ctx.fillStyle = 'rgba(0,0,0,0.5)';
        ctx.fillRect(x - 20 * s, y - 32 * s, 40 * s, 5);
        ctx.fillStyle = '#e4574a';
        ctx.fillRect(x - 20 * s, y - 32 * s, 40 * s * (b.hp / b.maxHp), 5);
      }
    }

    // The player: a white-cloaked little figure, axe in hand when built.
    this.drawPlayer(ctx, world, p.x - camX, p.y - camY);

    // Particles and floating labels.
    for (const pt of world.particles) {
      ctx.globalAlpha = clamp(pt.life / pt.max, 0, 1);
      ctx.fillStyle = pt.color;
      ctx.fillRect(pt.x - camX - pt.size / 2, pt.y - camY - pt.size / 2, pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = 'center';
    for (const f of world.floaters) {
      ctx.globalAlpha = clamp(f.life, 0, 1);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x - camX, f.y - camY);
    }
    ctx.globalAlpha = 1;

    // Night darkness: a dark sheet with holes punched for the player and each lit lamp.
    const light = world.lightLevel();
    if (light < 0.85) {
      const d = this.dark.getContext('2d');
      d.clearRect(0, 0, VIEW_W, VIEW_H);
      d.fillStyle = `rgba(10,8,24,${(0.85 - light) * 0.95})`;
      d.fillRect(0, 0, VIEW_W, VIEW_H);
      d.globalCompositeOperation = 'destination-out';
      const punch = (x, y, r) => {
        const g = d.createRadialGradient(x, y, r * 0.2, x, y, r);
        g.addColorStop(0, 'rgba(0,0,0,1)');
        g.addColorStop(1, 'rgba(0,0,0,0)');
        d.fillStyle = g;
        d.beginPath(); d.arc(x, y, r, 0, Math.PI * 2); d.fill();
      };
      punch(p.x - camX, p.y - camY, 150);
      for (const b of world.buildings) {
        if (b.kind === 'lamp' && b.lit && !b.broken) punch(b.x - camX, b.y - camY, BUILD.lampLightRadius);
      }
      d.globalCompositeOperation = 'source-over';
      ctx.drawImage(this.dark, 0, 0);
    }

    // Build ghost: where the next barricade or lamp would land (screen coords, from main.js).
    if (opts.buildGhost && screen === SCREEN_PLAY && !world.over) {
      const [gx, gy] = [opts.buildGhost.x, opts.buildGhost.y];
      ctx.globalAlpha = 0.55;
      if (opts.buildGhost.kind === 'barricade') this.drawBarricade(ctx, gx, gy, { hp: 1, maxHp: 1, broken: false });
      else this.drawLamp(ctx, gx, gy, { hp: 1, maxHp: 1, lit: true, broken: false, fuel: 1 }, world.clock);
      ctx.globalAlpha = 1;
    }

    // HUD, always on top: health, hunger, day, inventory, message.
    if (screen !== SCREEN_TITLE) this.drawHud(ctx, world, screen);
    if (screen === SCREEN_TITLE) this.drawTitle(ctx, world);
    if (screen === SCREEN_OVER) this.drawOver(ctx, world);
  }

  drawResource(ctx, res, x, y, clock) {
    const sway = Math.sin(clock * 1.5 + res.seed * 6) * 2;
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#171423';
    if (res.kind === KIND_BERRY) {
      ctx.fillStyle = COLORS.teal;
      ctx.beginPath(); ctx.ellipse(x, y, 22, 14, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.ellipse(x - 12, y - 8, 14, 10, -0.4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.berry;
      for (const [dx, dy] of [[-8, -6], [4, -10], [10, -2], [-2, 2]]) {
        ctx.beginPath(); ctx.arc(x + dx, y + dy, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    } else if (res.kind === KIND_DEADWOOD) {
      ctx.strokeStyle = COLORS.branch;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(x - 16, y + 6); ctx.lineTo(x + 14, y - 8); ctx.stroke();
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x - 6, y + 8); ctx.lineTo(x + 4, y - 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x + 2, y + 4); ctx.lineTo(x + 18, y + 2); ctx.stroke();
    } else if (res.kind === KIND_FLINT) {
      ctx.fillStyle = COLORS.flint;
      ctx.beginPath(); ctx.moveTo(x - 14, y + 6); ctx.lineTo(x - 6, y - 10); ctx.lineTo(x + 10, y - 8); ctx.lineTo(x + 14, y + 6); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#aab0ba';
      ctx.beginPath(); ctx.moveTo(x - 6, y - 10); ctx.lineTo(x + 2, y - 12); ctx.lineTo(x + 6, y - 2); ctx.closePath(); ctx.fill();
    } else if (res.kind === KIND_SUNFLOWER) {
      ctx.strokeStyle = COLORS.tealDark;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.quadraticCurveTo(x + sway, y, x + sway, y - 14); ctx.stroke();
      ctx.fillStyle = COLORS.lamp;
      for (let i = 0; i < 8; i += 1) {
        const a = (i / 8) * Math.PI * 2;
        ctx.beginPath(); ctx.ellipse(x + sway + Math.cos(a) * 11, y - 16 + Math.sin(a) * 11, 6, 3.5, a, 0, Math.PI * 2); ctx.fill();
      }
      ctx.fillStyle = '#7a4a12';
      ctx.beginPath(); ctx.arc(x + sway, y - 16, 7, 0, Math.PI * 2); ctx.fill();
    } else if (res.kind === KIND_TREE) {
      ctx.fillStyle = '#7a4a12';
      ctx.fillRect(x - 5, y - 6, 10, 22);
      ctx.fillStyle = COLORS.teal;
      ctx.beginPath(); ctx.arc(x, y - 22, 24, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x - 14, y - 10, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(x + 14, y - 10, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.tealLight;
      ctx.beginPath(); ctx.arc(x - 6, y - 28, 8, 0, Math.PI * 2); ctx.fill();
      // Chops left, as notches on the trunk.
      ctx.fillStyle = '#fff';
      for (let i = 0; i < res.amount; i += 1) ctx.fillRect(x - 9 + i * 6, y + 2, 4, 4);
    } else if (res.kind === KIND_RUIN) {
      ctx.fillStyle = COLORS.coral;
      ctx.beginPath(); ctx.moveTo(x - 20, y + 12); ctx.lineTo(x - 16, y - 26); ctx.lineTo(x + 4, y - 26); ctx.lineTo(x + 8, y + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = COLORS.coralDark;
      ctx.beginPath(); ctx.moveTo(x + 10, y + 12); ctx.lineTo(x + 14, y - 8); ctx.lineTo(x + 26, y - 8); ctx.lineTo(x + 28, y + 12); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  }

  drawBarricade(ctx, x, y, b) {
    ctx.save();
    ctx.translate(x, y);
    if (b.broken) ctx.rotate(0.5);
    ctx.strokeStyle = '#171423';
    ctx.lineWidth = 3;
    ctx.strokeStyle = COLORS.wood;
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(-20, -8); ctx.lineTo(20, -8); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-20, 2); ctx.lineTo(20, 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-14, -14); ctx.lineTo(-14, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(0, 10); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(14, -14); ctx.lineTo(14, 10); ctx.stroke();
    ctx.strokeStyle = '#171423';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(-24, -14); ctx.lineTo(24, 8); ctx.stroke();
    if (b.broken) {
      ctx.strokeStyle = '#3a3350';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(24, -14); ctx.stroke();
    } else if (b.hp < b.maxHp) {
      // A cracked barricade shows its damage.
      ctx.fillStyle = '#e4574a';
      ctx.fillRect(-18, -16, 36 * (1 - b.hp / b.maxHp), 3);
    }
    ctx.restore();
  }

  drawLamp(ctx, x, y, b, clock) {
    const lit = b.lit && !b.broken;
    const flicker = lit ? 1 + Math.sin(clock * 7 + x) * 0.06 : 1;
    if (lit) {
      const g = ctx.createRadialGradient(x, y - 26, 4, x, y - 26, 90 * flicker);
      g.addColorStop(0, 'rgba(255,224,102,0.5)');
      g.addColorStop(1, 'rgba(255,224,102,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y - 26, 90 * flicker, 0, Math.PI * 2); ctx.fill();
    }
    ctx.strokeStyle = '#171423';
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#4a4038';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x, y + 12); ctx.lineTo(x, y - 18); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x - 10, y + 12); ctx.lineTo(x + 10, y + 12); ctx.stroke();
    ctx.fillStyle = lit ? COLORS.lampCore : '#6a6258';
    ctx.beginPath(); ctx.arc(x, y - 26, 12 * flicker, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#171423';
    ctx.lineWidth = 2;
    ctx.stroke();
    if (b.broken) {
      ctx.strokeStyle = '#3a3350';
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x - 12, y - 38); ctx.lineTo(x + 12, y - 14); ctx.stroke();
    }
  }

  drawPlayer(ctx, world, x, y) {
    const p = world.player;
    const bob = Math.sin(p.walk) * 2;
    const hurtFlash = p.hurt > 0;
    ctx.save();
    ctx.translate(x, y + bob * 0.3);
    // Paper shadow.
    ctx.fillStyle = 'rgba(20,16,35,0.3)';
    ctx.beginPath(); ctx.ellipse(0, 12, 16, 6, 0, 0, Math.PI * 2); ctx.fill();
    // Cloak: a white paper triangle with an ink edge.
    ctx.fillStyle = hurtFlash ? '#ffb3ab' : COLORS.cloak;
    ctx.strokeStyle = '#171423';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, -26);
    ctx.quadraticCurveTo(14, -12, 13, 10);
    ctx.lineTo(-13, 10);
    ctx.quadraticCurveTo(-14, -12, 0, -26);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    // Hood and face.
    ctx.fillStyle = COLORS.cloak;
    ctx.beginPath(); ctx.arc(0, -24, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#f2c9a0';
    ctx.beginPath(); ctx.arc(p.facing * 3, -23, 6.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#171423';
    ctx.beginPath(); ctx.arc(p.facing * 3 - 2, -24, 1.2, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(p.facing * 3 + 3, -24, 1.2, 0, Math.PI * 2); ctx.fill();
    // Axe, raised while swinging.
    if (p.axe) {
      ctx.save();
      ctx.translate(p.facing * 12, -8);
      ctx.rotate(p.swing > 0 ? -1.1 : 0.5);
      ctx.strokeStyle = '#6b4a26';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(0, 10); ctx.lineTo(0, -12); ctx.stroke();
      ctx.fillStyle = '#aab0ba';
      ctx.beginPath(); ctx.moveTo(0, -12); ctx.lineTo(12, -6); ctx.lineTo(0, -2); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#171423';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();
  }

  drawHud(ctx, world, screen) {
    const p = world.player;
    const light = world.lightLevel();
    // Top-left panel: health and hunger with numbers.
    ctx.save();
    ctx.fillStyle = 'rgba(23,20,35,0.72)';
    ctx.beginPath(); ctx.roundRect(14, 12, 250, 64, 10); ctx.fill();
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#fff';
    ctx.fillText('血量', 24, 32);
    ctx.fillStyle = '#3a2a2a';
    ctx.fillRect(70, 20, 180, 14);
    ctx.fillStyle = p.hp > 30 ? '#e4574a' : '#ff2e3e';
    ctx.fillRect(70, 20, 180 * (p.hp / PLAYER.maxHp), 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${Math.ceil(p.hp)} / ${PLAYER.maxHp}`, 100, 32);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('饥饿', 24, 60);
    ctx.fillStyle = '#3a2a2a';
    ctx.fillRect(70, 48, 180, 14);
    ctx.fillStyle = p.hunger > 30 ? '#ffb13c' : '#ff2e3e';
    ctx.fillRect(70, 48, 180 * (p.hunger / PLAYER.maxHunger), 14);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 13px monospace';
    ctx.fillText(`${Math.ceil(p.hunger)} / ${PLAYER.maxHunger}`, 100, 60);
    ctx.restore();

    // Top-centre: day, phase, and how the night is going.
    const phaseName = { [PHASE_DAY]: '白天', [PHASE_DUSK]: '黄昏', [PHASE_NIGHT]: '夜晚', [PHASE_DAWN]: '破晓' }[world.phase];
    const phaseLeft = Math.ceil(DAY.cycle - world.time);
    ctx.save();
    ctx.fillStyle = 'rgba(23,20,35,0.72)';
    ctx.beginPath(); ctx.roundRect(VIEW_W / 2 - 130, 12, 260, 34, 10); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`第 ${world.day} 天 · ${phaseName} · 剩 ${phaseLeft} 秒`, VIEW_W / 2, 35);
    // A thin day-progress strip under it.
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(VIEW_W / 2 - 130, 48, 260, 4);
    ctx.fillStyle = world.phase === PHASE_NIGHT ? '#ff2e3e' : '#ffe066';
    ctx.fillRect(VIEW_W / 2 - 130, 48, 260 * (world.time / DAY.cycle), 4);
    ctx.restore();

    // Top-right: nights survived and beasts repelled.
    ctx.save();
    ctx.fillStyle = 'rgba(23,20,35,0.72)';
    ctx.beginPath(); ctx.roundRect(VIEW_W - 214, 12, 200, 34, 10); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`活过 ${world.nightsSurvived} / ${DAY.nightsToWin} 夜 · 退兽 ${world.beastsRepelled}`, VIEW_W - 114, 35);
    ctx.restore();

    // Bottom: five inventory slots, always visible.
    const slotW = 64; const gap = 8;
    const totalW = 5 * slotW + 4 * gap;
    const startX = (VIEW_W - totalW) / 2;
    const y = VIEW_H - 78;
    ctx.save();
    ctx.textAlign = 'center';
    for (let i = 0; i < 5; i += 1) {
      const x = startX + i * (slotW + gap);
      const selected = world.selectedSlot === i;
      ctx.fillStyle = selected ? 'rgba(255,224,102,0.9)' : 'rgba(23,20,35,0.72)';
      ctx.beginPath(); ctx.roundRect(x, y, slotW, slotW, 8); ctx.fill();
      ctx.strokeStyle = selected ? '#ffe066' : 'rgba(255,255,255,0.35)';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      this.drawSlotIcon(ctx, SLOT_KEYS[i], x + slotW / 2, y + 26);
      ctx.fillStyle = selected ? '#171423' : '#fff';
      ctx.font = 'bold 12px sans-serif';
      ctx.fillText(SLOT_NAMES[i], x + slotW / 2, y + 48);
      ctx.font = 'bold 16px monospace';
      ctx.fillText(`×${world.inventory[SLOT_KEYS[i]]}`, x + slotW / 2, y + 62);
      if (i === 0 || i === 3) {
        // Slot numbers, so the 1–5 keys are discoverable.
        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText(`${i + 1}`, x + 5, y + 13);
        ctx.textAlign = 'center';
      }
    }
    // Axe chip beside the slots.
    ctx.fillStyle = world.player.axe ? 'rgba(255,224,102,0.9)' : 'rgba(23,20,35,0.5)';
    ctx.beginPath(); ctx.roundRect(startX + totalW + 10, y + 8, 92, 48, 8); ctx.fill();
    ctx.fillStyle = world.player.axe ? '#171423' : '#aaa';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText(world.player.axe ? '斧头 ✓' : '斧头 —', startX + totalW + 56, y + 38);
    ctx.restore();

    // Controls hint, bottom-left, two short lines so it never runs under the inventory.
    ctx.save();
    ctx.fillStyle = 'rgba(23,20,35,0.6)';
    ctx.beginPath(); ctx.roundRect(14, VIEW_H - 58, 300, 44, 8); ctx.fill();
    ctx.fillStyle = '#eee';
    ctx.font = '13px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('WASD 移动 · E 采集/挥斧 · F 吃浆果', 24, VIEW_H - 40);
    ctx.fillText('C 做斧 · Q 拒马 · T 灯柱 · 1–5 选格', 24, VIEW_H - 21);
    ctx.restore();

    // Message toast.
    if (world.message && world.clock < world.messageUntil) {
      ctx.save();
      ctx.font = 'bold 16px sans-serif';
      const w = ctx.measureText(world.message).width + 32;
      ctx.fillStyle = 'rgba(23,20,35,0.8)';
      ctx.beginPath(); ctx.roundRect((VIEW_W - w) / 2, 92, w, 34, 8); ctx.fill();
      ctx.fillStyle = '#ffe066';
      ctx.textAlign = 'center';
      ctx.fillText(world.message, VIEW_W / 2, 115);
      ctx.restore();
    }
    void light;
  }

  drawSlotIcon(ctx, kind, x, y) {
    ctx.save();
    ctx.translate(x, y);
    if (kind === 'berry') {
      ctx.fillStyle = '#d63d5c';
      ctx.beginPath(); ctx.arc(-4, 2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(5, -2, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2e7f7a';
      ctx.beginPath(); ctx.ellipse(0, -8, 6, 3, -0.4, 0, Math.PI * 2); ctx.fill();
    } else if (kind === 'branch') {
      ctx.strokeStyle = '#c9a06a';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.moveTo(-10, 8); ctx.lineTo(10, -8); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-2, 2); ctx.lineTo(4, -8); ctx.stroke();
    } else if (kind === 'flint') {
      ctx.fillStyle = '#aab0ba';
      ctx.beginPath(); ctx.moveTo(-9, 6); ctx.lineTo(-3, -9); ctx.lineTo(9, -6); ctx.lineTo(8, 7); ctx.closePath(); ctx.fill();
    } else if (kind === 'wood') {
      ctx.fillStyle = '#8a5a2b';
      ctx.fillRect(-10, -7, 20, 7);
      ctx.fillRect(-10, 2, 20, 7);
      ctx.fillStyle = '#c9a06a';
      ctx.fillRect(-10, -7, 4, 7);
      ctx.fillRect(-10, 2, 4, 7);
    } else if (kind === 'lightseed') {
      ctx.fillStyle = '#ffe066';
      ctx.save(); ctx.rotate(Math.PI / 4); ctx.fillRect(-6, -6, 12, 12); ctx.restore();
      ctx.fillStyle = '#fff3b0';
      ctx.fillRect(-2, -2, 4, 4);
    }
    ctx.restore();
  }

  drawTitle(ctx, world) {
    ctx.save();
    ctx.fillStyle = 'rgba(18,14,30,0.62)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 64px serif';
    ctx.fillText('种昼者', VIEW_W / 2, 190);
    ctx.fillStyle = '#f7f3e8';
    ctx.font = '28px serif';
    ctx.fillText('D A Y S E E D', VIEW_W / 2, 232);
    ctx.font = '17px sans-serif';
    ctx.fillStyle = '#e9c96e';
    ctx.fillText('被墨海吞没的金黄盐岛。白天采食攒光，黄昏布灯，夜里守住最后一圈白昼。', VIEW_W / 2, 280);
    ctx.fillStyle = '#fff';
    ctx.font = '16px sans-serif';
    const lines = [
      'WASD / 方向键 移动　　E / 空格 采集 · 砍树 · 挥斧',
      'F 吃浆果回饥饿　　C 用枯枝 + 燧石做斧头',
      'Q 在鼠标处建拒马（2 木材 + 1 枯枝）　　T 建灯柱（3 光籽）',
      '数字键 1–5 选物品栏　　M 静音　　活过 3 夜获胜',
    ];
    lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 340 + i * 30));
    ctx.fillStyle = '#ffe066';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('按 Enter 或点一下开始', VIEW_W / 2, 500);
    ctx.restore();
    void world;
  }

  drawOver(ctx, world) {
    ctx.save();
    ctx.fillStyle = world.won ? 'rgba(255,233,168,0.82)' : 'rgba(18,14,30,0.78)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.textAlign = 'center';
    if (world.won) {
      ctx.fillStyle = '#7a4a12';
      ctx.font = 'bold 56px serif';
      ctx.fillText('你种住了白昼', VIEW_W / 2, 300);
      ctx.fillStyle = '#5a3a10';
      ctx.font = '20px sans-serif';
      ctx.fillText(`活过了 ${world.nightsSurvived} 夜，退走了 ${world.beastsRepelled} 头墨兽。`, VIEW_W / 2, 350);
    } else {
      ctx.fillStyle = '#e4574a';
      ctx.font = 'bold 56px serif';
      ctx.fillText('墨海漫过了灯园', VIEW_W / 2, 300);
      ctx.fillStyle = '#f7f3e8';
      ctx.font = '20px sans-serif';
      ctx.fillText(`活过了 ${world.nightsSurvived} 夜，退走了 ${world.beastsRepelled} 头墨兽。`, VIEW_W / 2, 350);
    }
    ctx.fillStyle = world.won ? '#7a4a12' : '#ffe066';
    ctx.font = 'bold 20px sans-serif';
    ctx.fillText('按 R 重新开始', VIEW_W / 2, 420);
    ctx.restore();
  }
}
