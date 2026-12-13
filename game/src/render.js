// All drawing for Lantern Tide: the dusk lake, the angler on the dock, the
// line and bobber, fish shapes per species, and every panel (HUD, meters,
// catch card, log and shop). Pure canvas, no images.
import { FISH, SPOTS } from './fish.js';

export const W = 1280;
export const H = 800;
const WATER_Y = 430;

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align = 'left', weight = '') {
  ctx.font = `${weight} ${size}px Georgia, serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

const PHASES = {
  day: { sky: ['#7ec8e3', '#cfeef7', '#fdf3d8'], sun: '#fff3b0', water: ['#2e86ab', '#14506e'], hill: '#4a7c59' },
  dusk: { sky: ['#2b3a67', '#b56576', '#f2a65a'], sun: '#ffd166', water: ['#27567d', '#12283f'], hill: '#24382e' },
  night: { sky: ['#0b1026', '#1b2a4a', '#35507a'], sun: '#f4f1de', water: ['#16324f', '#081827'], hill: '#101d18' },
};

function drawSky(ctx, S, t) {
  const p = PHASES[S.phase];
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, p.sky[0]); g.addColorStop(0.62, p.sky[1]); g.addColorStop(1, p.sky[2]);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, WATER_Y);
  if (S.phase !== 'day') {
    ctx.fillStyle = 'rgba(255,255,255,.85)';
    for (let i = 0; i < 90; i++) {
      const x = (i * 173) % W, y = (i * 97) % 300;
      const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 0.001 + i));
      ctx.globalAlpha = tw * (S.phase === 'night' ? 0.9 : 0.45);
      ctx.fillRect(x, y, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // Sun or moon, low over the water.
  const sx = 1010, sy = S.phase === 'day' ? 120 : 300;
  const glow = ctx.createRadialGradient(sx, sy, 8, sx, sy, 190);
  glow.addColorStop(0, p.sun); glow.addColorStop(0.25, p.sun + '88'); glow.addColorStop(1, 'transparent');
  ctx.fillStyle = glow;
  ctx.fillRect(sx - 200, sy - 200, 400, 400);
  ctx.fillStyle = p.sun;
  ctx.beginPath(); ctx.arc(sx, sy, S.phase === 'night' ? 34 : 44, 0, Math.PI * 2); ctx.fill();
  if (S.phase === 'night') {
    ctx.fillStyle = p.sky[1];
    ctx.beginPath(); ctx.arc(sx + 16, sy - 8, 30, 0, Math.PI * 2); ctx.fill();
  }
  // Layered hills and a pine shore.
  ctx.fillStyle = p.hill;
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 40) ctx.lineTo(x, WATER_Y - 46 - 34 * Math.sin(x * 0.004 + 1.7) - 14 * Math.sin(x * 0.013));
  ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,.28)';
  for (let i = 0; i < 46; i++) {
    const x = (i * 61) % W, base = WATER_Y - 8 - ((i * 37) % 40), h = 34 + ((i * 53) % 42);
    ctx.beginPath();
    ctx.moveTo(x, base - h); ctx.lineTo(x - 9, base); ctx.lineTo(x + 9, base); ctx.closePath(); ctx.fill();
  }
}

function drawWater(ctx, S, t) {
  const p = PHASES[S.phase];
  const g = ctx.createLinearGradient(0, WATER_Y, 0, H);
  g.addColorStop(0, p.water[0]); g.addColorStop(1, p.water[1]);
  ctx.fillStyle = g;
  ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // Sun / moon glitter path.
  for (let i = 0; i < 70; i++) {
    const y = WATER_Y + 12 + ((i * 47) % 330);
    const spread = 26 + (y - WATER_Y) * 0.55;
    const x = 1010 + Math.sin(i * 12.9 + t * 0.0016) * spread;
    ctx.strokeStyle = `rgba(255,214,140,${0.10 + 0.16 * Math.abs(Math.sin(t * 0.002 + i))})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.moveTo(x - 14 - (i % 5) * 5, y); ctx.lineTo(x + 14 + (i % 5) * 5, y); ctx.stroke();
  }
  // Drifting wavelets.
  ctx.strokeStyle = 'rgba(255,255,255,.13)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 42; i++) {
    const x = ((i * 211 + t * 0.014 * (1 + (i % 3))) % (W + 120)) - 60;
    const y = WATER_Y + 26 + ((i * 83) % 330);
    ctx.beginPath();
    ctx.arc(x, y, 16 + (i % 4) * 7, Math.PI * 1.08, Math.PI * 1.55);
    ctx.stroke();
  }
  // Underwater silhouettes drifting past, so the lake feels alive.
  for (const f of S.ambient) {
    ctx.save();
    ctx.translate(f.x, f.y);
    ctx.scale(f.dir * f.size, f.size);
    ctx.fillStyle = 'rgba(6,24,38,.42)';
    fishPath(ctx, 1);
    ctx.fill();
    ctx.restore();
  }
  // Reeds at the shallows, rocks at Moon Rocks: the spot reads in frame.
  if (S.spot === 'reeds') drawReeds(ctx, t);
  if (S.spot === 'rocks') drawRocks(ctx);
  if (S.spot === 'lantern') drawLanternBuoys(ctx, t);
}

function drawReeds(ctx, t) {
  ctx.strokeStyle = '#2f6b4f';
  ctx.lineWidth = 4;
  for (let i = 0; i < 26; i++) {
    const x = 560 + i * 27 + ((i * 31) % 13);
    const sway = Math.sin(t * 0.0012 + i) * 7;
    ctx.beginPath();
    ctx.moveTo(x, H - 30);
    ctx.quadraticCurveTo(x + sway, 600, x + sway * 1.6, 492 + ((i * 41) % 70));
    ctx.stroke();
    ctx.fillStyle = '#7a4a21';
    ctx.beginPath(); ctx.ellipse(x + sway * 1.6, 486 + ((i * 41) % 70), 4, 13, 0.2, 0, Math.PI * 2); ctx.fill();
  }
}

function drawRocks(ctx) {
  for (const [x, y, w, h] of [[760, 560, 190, 74], [1010, 640, 260, 96], [620, 700, 170, 60]]) {
    ctx.fillStyle = '#3d4457';
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y + h / 2);
    ctx.lineTo(x - w / 3, y - h / 2); ctx.lineTo(x + w / 6, y - h / 1.6);
    ctx.lineTo(x + w / 2, y - h / 5); ctx.lineTo(x + w / 2.4, y + h / 2);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    ctx.beginPath();
    ctx.moveTo(x - w / 3, y - h / 2); ctx.lineTo(x + w / 6, y - h / 1.6); ctx.lineTo(x + w / 8, y);
    ctx.lineTo(x - w / 6, y + h / 6); ctx.closePath(); ctx.fill();
  }
}

function drawLanternBuoys(ctx, t) {
  for (let i = 0; i < 5; i++) {
    const x = 640 + i * 140, y = 520 + ((i * 67) % 170) + Math.sin(t * 0.0016 + i * 2) * 5;
    const glow = ctx.createRadialGradient(x, y, 2, x, y, 62);
    glow.addColorStop(0, 'rgba(255,190,90,.85)'); glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(x - 64, y - 64, 128, 128);
    ctx.fillStyle = '#8a4b2a';
    ctx.fillRect(x - 13, y + 8, 26, 9);
    ctx.fillStyle = '#ffd166';
    rr(ctx, x - 9, y - 16, 18, 24, 5); ctx.fill();
    ctx.strokeStyle = '#5d3a1a'; ctx.lineWidth = 2; ctx.stroke();
  }
}

// One fish silhouette, unit length, facing +x. Patterns are painted over it.
export function fishPath(ctx, len) {
  ctx.beginPath();
  ctx.moveTo(-0.5 * len, 0);
  ctx.quadraticCurveTo(-0.18 * len, -0.30 * len, 0.22 * len, -0.24 * len);
  ctx.quadraticCurveTo(0.48 * len, -0.10 * len, 0.5 * len, 0);
  ctx.quadraticCurveTo(0.48 * len, 0.12 * len, 0.2 * len, 0.24 * len);
  ctx.quadraticCurveTo(-0.2 * len, 0.30 * len, -0.5 * len, 0);
  ctx.closePath();
}

export function drawFish(ctx, fish, x, y, len, angle, flip = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.scale(1, flip);
  // Tail and fins first, behind the body.
  ctx.fillStyle = fish.fin;
  ctx.beginPath();
  ctx.moveTo(-0.44 * len, 0);
  ctx.lineTo(-0.72 * len, -0.30 * len);
  ctx.quadraticCurveTo(-0.60 * len, 0, -0.72 * len, 0.30 * len);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-0.05 * len, -0.22 * len);
  ctx.quadraticCurveTo(0.08 * len, -0.46 * len, 0.24 * len, -0.20 * len);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(0.05 * len, 0.16 * len);
  ctx.quadraticCurveTo(0.16 * len, 0.40 * len, 0.30 * len, 0.18 * len);
  ctx.closePath(); ctx.fill();
  // Body with a pale belly.
  fishPath(ctx, len);
  ctx.fillStyle = fish.body;
  ctx.fill();
  ctx.save();
  fishPath(ctx, len);
  ctx.clip();
  ctx.fillStyle = fish.belly;
  ctx.beginPath();
  ctx.ellipse(0.02 * len, 0.30 * len, 0.52 * len, 0.26 * len, 0, 0, Math.PI * 2);
  ctx.fill();
  paintPattern(ctx, fish, len);
  ctx.restore();
  fishPath(ctx, len);
  ctx.strokeStyle = 'rgba(10,20,30,.35)';
  ctx.lineWidth = Math.max(1.4, len * 0.012);
  ctx.stroke();
  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(10,20,30,.30)';
  ctx.beginPath();
  ctx.arc(0.24 * len, 0, 0.20 * len, -1.1, 1.1);
  ctx.stroke();
  ctx.fillStyle = '#12222e';
  ctx.beginPath(); ctx.arc(0.36 * len, -0.07 * len, Math.max(2.4, len * 0.032), 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(0.375 * len, -0.085 * len, Math.max(0.9, len * 0.012), 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

function paintPattern(ctx, fish, len) {
  ctx.fillStyle = fish.fin;
  ctx.strokeStyle = fish.fin;
  if (fish.pattern === 'bars' || fish.pattern === 'stripe') {
    for (let i = 0; i < 5; i++) {
      ctx.globalAlpha = 0.55;
      ctx.fillRect((-0.34 + i * 0.16) * len, -0.3 * len, 0.055 * len, 0.6 * len);
    }
    ctx.globalAlpha = 1;
  } else if (fish.pattern === 'spots') {
    for (let i = 0; i < 26; i++) {
      const x = (-0.42 + ((i * 37) % 80) / 100) * len;
      const y = (-0.2 + ((i * 53) % 38) / 100) * len;
      ctx.globalAlpha = 0.6;
      ctx.beginPath(); ctx.arc(x, y, len * 0.022, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
  } else if (fish.pattern === 'scales' || fish.pattern === 'plates') {
    ctx.lineWidth = Math.max(1.2, len * 0.01);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 7; c++) {
      ctx.globalAlpha = 0.45;
      ctx.beginPath();
      ctx.arc((-0.38 + c * 0.12 + (r % 2) * 0.06) * len, (-0.16 + r * 0.11) * len, len * 0.065, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  } else if (fish.pattern === 'koi') {
    for (const [x, y, r] of [[-0.2, -0.08, 0.16], [0.12, 0.06, 0.13], [0.34, -0.1, 0.09]]) {
      ctx.beginPath(); ctx.ellipse(x * len, y * len, r * len, r * 0.62 * len, 0.4, 0, Math.PI * 2); ctx.fill();
    }
  } else if (fish.pattern === 'moon') {
    ctx.fillStyle = '#e9c46a';
    ctx.beginPath(); ctx.arc(0.02 * len, -0.04 * len, 0.17 * len, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = fish.body;
    ctx.beginPath(); ctx.arc(0.09 * len, -0.09 * len, 0.15 * len, 0, Math.PI * 2); ctx.fill();
  } else if (fish.pattern === 'whiskers') {
    ctx.lineWidth = Math.max(1.6, len * 0.014);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(0.46 * len, 0.05 * len * s);
      ctx.quadraticCurveTo(0.66 * len, 0.16 * len * s, 0.78 * len, 0.30 * len * s);
      ctx.stroke();
    }
  } else if (fish.pattern === 'pike') {
    ctx.globalAlpha = 0.5;
    for (let i = 0; i < 18; i++) {
      ctx.beginPath();
      ctx.ellipse((-0.4 + ((i * 29) % 78) / 100) * len, (-0.16 + ((i * 41) % 30) / 100) * len, len * 0.045, len * 0.018, 0.3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
}

export const ROD_TIP = { x: 352, y: 300 };
const DOCK_Y = 560;

function drawDock(ctx, S, t) {
  // Posts and planks.
  ctx.fillStyle = '#4a3421';
  for (const x of [40, 180, 320, 452]) ctx.fillRect(x, DOCK_Y, 22, 190);
  ctx.fillStyle = '#6f4c2c';
  ctx.fillRect(0, DOCK_Y - 16, 500, 22);
  ctx.strokeStyle = 'rgba(0,0,0,.35)';
  ctx.lineWidth = 2;
  for (let x = 8; x < 500; x += 46) { ctx.beginPath(); ctx.moveTo(x, DOCK_Y - 16); ctx.lineTo(x, DOCK_Y + 6); ctx.stroke(); }
  ctx.fillStyle = 'rgba(255,255,255,.10)';
  ctx.fillRect(0, DOCK_Y - 16, 500, 4);
  // A lantern on a post, lit as the light goes.
  const lx = 96, ly = 430;
  ctx.fillStyle = '#3a2a18';
  ctx.fillRect(lx - 5, ly, 10, DOCK_Y - ly - 14);
  if (S.phase !== 'day') {
    const glow = ctx.createRadialGradient(lx, ly - 22, 4, lx, ly - 22, 130);
    glow.addColorStop(0, 'rgba(255,196,96,.9)'); glow.addColorStop(1, 'transparent');
    ctx.fillStyle = glow;
    ctx.fillRect(lx - 132, ly - 154, 264, 264);
  }
  ctx.fillStyle = S.phase === 'day' ? '#cfd8dc' : '#ffd166';
  rr(ctx, lx - 15, ly - 44, 30, 42, 7); ctx.fill();
  ctx.strokeStyle = '#3a2a18'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(lx - 15, ly - 23); ctx.lineTo(lx + 15, ly - 23); ctx.stroke();
  // Tackle box and a bucket that fills with the day's catch.
  ctx.fillStyle = '#b5452f';
  rr(ctx, 150, DOCK_Y - 52, 74, 38, 6); ctx.fill();
  ctx.fillStyle = '#8c3320'; ctx.fillRect(150, DOCK_Y - 52, 74, 10);
  ctx.fillStyle = '#90a4ae';
  ctx.beginPath();
  ctx.moveTo(408, DOCK_Y - 46); ctx.lineTo(466, DOCK_Y - 46); ctx.lineTo(458, DOCK_Y - 14); ctx.lineTo(416, DOCK_Y - 14);
  ctx.closePath(); ctx.fill();
  if (S.caughtToday > 0) {
    const mini = FISH[S.caughtToday % FISH.length];
    drawFish(ctx, mini, 437, DOCK_Y - 50, 52, -0.5 + Math.sin(t * 0.01) * 0.08);
  }
  drawAngler(ctx, S, t);
}

function drawAngler(ctx, S, t) {
  const x = 292, feet = DOCK_Y - 16;
  const lean = S.mode === 'reeling' ? 0.16 + Math.sin(t * 0.02) * 0.03 : S.mode === 'charging' ? -0.12 - S.power * 0.14 : 0.03;
  ctx.save();
  ctx.translate(x, feet);
  ctx.rotate(lean * 0.4);
  // Legs, coat, head, hat.
  ctx.strokeStyle = '#2e3d54'; ctx.lineWidth = 15; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(0, -74); ctx.lineTo(-16, 0); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(2, -74); ctx.lineTo(24, 0); ctx.stroke();
  ctx.fillStyle = '#c65d3b';
  rr(ctx, -24, -152, 52, 86, 16); ctx.fill();
  ctx.fillStyle = '#a34a2c';
  ctx.fillRect(-24, -92, 52, 9);
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(4, -172, 21, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e9c46a';
  ctx.beginPath(); ctx.ellipse(4, -188, 34, 9, -0.08, 0, Math.PI * 2); ctx.fill();
  rr(ctx, -16, -208, 40, 24, 8); ctx.fill();
  ctx.fillStyle = '#264653';
  ctx.beginPath(); ctx.arc(14, -172, 3, 0, Math.PI * 2); ctx.fill();
  // Scarf in the evening breeze.
  ctx.strokeStyle = '#2a9d8f'; ctx.lineWidth = 9;
  ctx.beginPath();
  ctx.moveTo(-8, -152);
  ctx.quadraticCurveTo(-42, -146 + Math.sin(t * 0.004) * 6, -66, -132 + Math.sin(t * 0.005 + 1) * 8);
  ctx.stroke();
  ctx.restore();
  // Arms and rod, aimed by the cast state.
  const hand = { x: x + 34, y: feet - 116 };
  const tip = rodTip(S, t);
  ctx.strokeStyle = '#c65d3b'; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(x + 12, feet - 132); ctx.lineTo(hand.x, hand.y); ctx.stroke();
  ctx.strokeStyle = '#f2c49b'; ctx.lineWidth = 10;
  ctx.beginPath(); ctx.moveTo(hand.x, hand.y); ctx.lineTo(hand.x + 14, hand.y - 6); ctx.stroke();
  ctx.strokeStyle = '#5d4037'; ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(hand.x - 26, hand.y + 16);
  const bend = S.mode === 'reeling' ? S.tension * 46 : S.mode === 'charging' ? S.power * 22 : 6;
  ctx.quadraticCurveTo((hand.x + tip.x) / 2, (hand.y + tip.y) / 2 - bend, tip.x, tip.y + bend * 0.7);
  ctx.stroke();
  // Reel.
  ctx.fillStyle = '#37474f';
  ctx.beginPath(); ctx.arc(hand.x + 4, hand.y + 14, 11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#ffd166'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(hand.x + 4, hand.y + 14, 7, t * 0.02, t * 0.02 + 4); ctx.stroke();
}

export function rodTip(S, t) {
  if (S.mode === 'charging') return { x: ROD_TIP.x - S.power * 90, y: ROD_TIP.y - 60 - S.power * 40 };
  if (S.mode === 'casting') return { x: ROD_TIP.x + 70, y: ROD_TIP.y - 30 };
  return { x: ROD_TIP.x, y: ROD_TIP.y + Math.sin(t * 0.002) * 3 };
}

function drawLine(ctx, S, t) {
  const tip = rodTip(S, t);
  if (S.mode === 'idle' || S.mode === 'charging') {
    // Lure dangling from the tip, swinging while you aim.
    const sway = Math.sin(t * 0.003) * 12;
    const lx = tip.x + 16 + sway, ly = tip.y + 74;
    ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(tip.x, tip.y); ctx.quadraticCurveTo(tip.x + 8, tip.y + 40, lx, ly); ctx.stroke();
    drawBobber(ctx, lx, ly, 0);
    return;
  }
  const b = S.bobber;
  ctx.strokeStyle = 'rgba(255,255,255,.8)';
  ctx.lineWidth = 1.7;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  const sag = S.mode === 'reeling' ? 6 : 46;
  ctx.quadraticCurveTo((tip.x + b.x) / 2, Math.min(tip.y, b.y) + sag, b.x, b.y);
  ctx.stroke();
  if (S.mode === 'waiting' || S.mode === 'bite') {
    // Ripples widening from the bobber; a bite ring flashes gold.
    for (let i = 0; i < 3; i++) {
      const r = 12 + ((t * 0.03 + i * 22) % 64);
      ctx.strokeStyle = S.mode === 'bite' ? `rgba(255,209,102,${0.85 - r / 90})` : `rgba(255,255,255,${0.34 - r / 220})`;
      ctx.lineWidth = S.mode === 'bite' ? 3.4 : 2;
      ctx.beginPath(); ctx.ellipse(b.x, b.y + 4, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
    }
    drawBobber(ctx, b.x, b.y, S.mode === 'bite' ? 7 : Math.sin(t * 0.004) * 2.4);
    if (S.mode === 'bite') text(ctx, '!', b.x, b.y - 52, 54, '#ffd166', 'center', 'bold');
  }
  if (S.mode === 'reeling' && S.hooked) {
    const f = S.fishPos;
    ctx.strokeStyle = 'rgba(255,255,255,.55)';
    ctx.beginPath(); ctx.moveTo(b.x, b.y); ctx.lineTo(f.x, f.y); ctx.stroke();
    drawFish(ctx, S.hooked, f.x, f.y, 90 + S.hookedKg * 16, f.angle, f.dir);
    for (const s of S.splashes) {
      ctx.strokeStyle = `rgba(255,255,255,${Math.max(0, s.life)})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath(); ctx.ellipse(s.x, s.y, s.r, s.r * 0.34, 0, 0, Math.PI * 2); ctx.stroke();
    }
  }
}

function drawBobber(ctx, x, y, dip) {
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(x, y + dip, 9, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#faf3e3';
  ctx.beginPath(); ctx.arc(x, y + dip, 9, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(10,20,30,.4)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y + dip, 9, 0, Math.PI * 2); ctx.stroke();
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(x - 1.6, y + dip - 17, 3.2, 9);
}

function panel(ctx, x, y, w, h, alpha = 0.82) {
  ctx.fillStyle = `rgba(13,24,40,${alpha})`;
  rr(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,233,189,.4)'; ctx.lineWidth = 1.6; ctx.stroke();
}

function drawHud(ctx, S) {
  panel(ctx, 18, 16, 430, 86);
  text(ctx, 'Lantern Tide', 38, 44, 34, '#ffe9bd', 'left', 'bold');
  text(ctx, `${phaseLabel(S)} · ${SPOTS.find((s) => s.id === S.spot).name}`, 38, 78, 19, '#bcd6ea');
  panel(ctx, 880, 16, 382, 86);
  text(ctx, `Coins  ${S.coins}`, 906, 44, 27, '#ffd166', 'left', 'bold');
  text(ctx, `Caught today ${S.caughtToday}   ·   Best ${S.bestKg.toFixed(2)} kg`, 906, 78, 19, '#e8f2f8');
  // Spot tabs.
  SPOTS.forEach((spot, i) => {
    const x = 470 + i * 128, active = S.spot === spot.id;
    ctx.fillStyle = active ? 'rgba(255,209,102,.92)' : 'rgba(13,24,40,.78)';
    rr(ctx, x, 16, 118, 44, 10); ctx.fill();
    ctx.strokeStyle = 'rgba(255,233,189,.45)'; ctx.stroke();
    text(ctx, `${spot.key} ${spot.name.split(' ')[0]}`, x + 59, 39, 19, active ? '#263238' : '#ffe9bd', 'center', 'bold');
  });
  text(ctx, 'L log & shop · H help · M sound', 640, 84, 17, 'rgba(255,233,189,.85)', 'center');
  if (S.message) {
    panel(ctx, 340, 112, 600, 52, 0.78);
    text(ctx, S.message, 640, 139, 23, '#fff6dd', 'center');
  }
}

export function phaseLabel(S) {
  return { day: 'Afternoon', dusk: 'Dusk', night: 'Night' }[S.phase];
}

function drawMeters(ctx, S) {
  if (S.mode === 'charging') {
    panel(ctx, 470, 668, 340, 74);
    text(ctx, 'CAST POWER', 640, 690, 18, '#ffe9bd', 'center', 'bold');
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    rr(ctx, 496, 706, 288, 20, 9); ctx.fill();
    const sweet = S.power >= 0.55 && S.power <= 0.85;
    ctx.fillStyle = sweet ? '#8ac926' : S.power > 0.92 ? '#e4572e' : '#ffd166';
    rr(ctx, 496, 706, 288 * S.power, 20, 9); ctx.fill();
    ctx.strokeStyle = 'rgba(138,201,38,.9)'; ctx.lineWidth = 2.4;
    rr(ctx, 496 + 288 * 0.55, 703, 288 * 0.3, 26, 9); ctx.stroke();
    text(ctx, sweet ? 'sweet spot — release!' : 'release to cast', 640, 690 + 0, 1, 'transparent', 'center');
  }
  if (S.mode === 'reeling') {
    panel(ctx, 400, 656, 480, 96);
    text(ctx, S.fishRunning ? 'IT RUNS — ease off!' : 'HOLD to reel · keep tension in the green', 640, 680, 20, '#ffe9bd', 'center', 'bold');
    ctx.fillStyle = 'rgba(255,255,255,.16)';
    rr(ctx, 436, 696, 408, 22, 10); ctx.fill();
    const zone = S.lineZone;
    ctx.fillStyle = 'rgba(138,201,38,.55)';
    ctx.fillRect(436 + 408 * zone[0], 696, 408 * (zone[1] - zone[0]), 22);
    ctx.fillStyle = S.tension > 0.92 ? '#e4572e' : '#ffd166';
    rr(ctx, 436, 696, 408 * Math.min(1, S.tension), 22, 10); ctx.fill();
    text(ctx, `distance ${Math.max(0, S.distance).toFixed(1)} m`, 640, 736, 18, '#bcd6ea', 'center');
  }
  if (S.mode === 'bite') {
    text(ctx, 'STRIKE!  Space / click', 640, 640, 40, '#ffd166', 'center', 'bold');
  }
}

function stars(rarity) { return '★'.repeat(rarity) + '☆'.repeat(5 - rarity); }

function drawCatchCard(ctx, S) {
  const c = S.lastCatch;
  if (!c) return;
  panel(ctx, 790, 190, 420, 330, 0.92);
  text(ctx, c.isNew ? 'NEW SPECIES!' : 'CAUGHT!', 1000, 232, 30, '#ffd166', 'center', 'bold');
  drawFish(ctx, c.fish, 1000, 330, 185 + Math.min(55, c.kg * 12), -0.06);
  text(ctx, c.fish.name, 1000, 414, 32, '#fff6dd', 'center', 'bold');
  text(ctx, `${stars(c.fish.rarity)}   ${c.kg.toFixed(2)} kg   ·   ${c.coins} coins`, 1000, 452, 22, '#bcd6ea', 'center');
  text(ctx, c.note, 1000, 486, 19, '#ffe9bd', 'center');
}

export const SHOP = [
  { id: 'rod', name: 'Longer Rod', desc: 'casts farther, deeper water', base: 60 },
  { id: 'line', name: 'Braided Line', desc: 'a wider safe tension zone', base: 55 },
  { id: 'lure', name: 'Glow Lure', desc: 'rare fish bite more often', base: 80 },
  { id: 'lantern', name: 'Bright Lantern', desc: 'bites come sooner at night', base: 45 },
];

export function shopPrice(S, item) {
  return Math.round(item.base * Math.pow(1.9, S.gear[item.id]));
}

function drawLogShop(ctx, S) {
  panel(ctx, 90, 92, 1100, 616, 0.94);
  text(ctx, "The Day's Log", 130, 138, 36, '#ffe9bd', 'left', 'bold');
  text(ctx, `${S.caughtToday} caught · ${S.earnedToday} coins earned · best ${S.bestKg.toFixed(2)} kg`, 130, 176, 21, '#bcd6ea');
  FISH.forEach((fish, i) => {
    const col = i % 3, row = Math.floor(i / 3);
    const x = 124 + col * 226, y = 222 + row * 96;
    const rec = S.dex[fish.id];
    ctx.fillStyle = rec ? 'rgba(255,233,189,.10)' : 'rgba(255,255,255,.045)';
    rr(ctx, x, y, 214, 84, 12); ctx.fill();
    if (rec) {
      drawFish(ctx, fish, x + 48, y + 42, 76, 0);
      text(ctx, fish.name, x + 96, y + 28, 16.5, '#fff6dd', 'left', 'bold');
      text(ctx, `×${rec.count} · best ${rec.best.toFixed(2)} kg`, x + 96, y + 56, 15, '#bcd6ea');
    } else {
      ctx.save(); ctx.globalAlpha = 0.35;
      drawFish(ctx, { ...fish, body: '#33475b', fin: '#22303f', belly: '#33475b' }, x + 48, y + 42, 76, 0);
      ctx.restore();
      text(ctx, '???', x + 96, y + 28, 17, '#8fa8bc', 'left', 'bold');
      text(ctx, `${SPOTS.find((s) => s.id === fish.spot).name.split(' ')[0]} · ${fish.time}`, x + 96, y + 56, 15, '#8fa8bc');
    }
  });
  text(ctx, 'Tackle Shop — press 4–7 to buy', 916, 138, 25, '#ffd166', 'center', 'bold');
  SHOP.forEach((item, i) => {
    const y = 196 + i * 104;
    const lvl = S.gear[item.id];
    const price = shopPrice(S, item);
    ctx.fillStyle = 'rgba(255,255,255,.06)';
    rr(ctx, 806, y, 330, 90, 12); ctx.fill();
    text(ctx, `${i + 4}  ${item.name}  ${'●'.repeat(lvl)}${'○'.repeat(3 - lvl)}`, 826, y + 28, 21, '#fff6dd', 'left', 'bold');
    text(ctx, item.desc, 826, y + 56, 17, '#bcd6ea');
    text(ctx, lvl >= 3 ? 'MAX' : `${price} coins`, 1116, y + 28, 20, S.coins >= price && lvl < 3 ? '#ffd166' : '#8fa8bc', 'right', 'bold');
  });
  text(ctx, 'L or Esc to return to the water', 640, 678, 19, 'rgba(255,233,189,.85)', 'center');
}

function drawHelp(ctx) {
  panel(ctx, 290, 150, 700, 470, 0.94);
  text(ctx, 'How to fish Lantern Tide', 640, 200, 34, '#ffe9bd', 'center', 'bold');
  const lines = [
    'Hold Space or the mouse to charge, release to cast.',
    'Land in the green sweet spot for deep water and rarer fish.',
    'Watch the bobber: nibbles tease, a plunge with ! is the bite.',
    'Strike fast, then hold to reel. Keep tension in the green:',
    'too slack and it shakes free, too tight and the line snaps.',
    'When the fish runs, let go until it tires.',
    'Keys 1–3 choose Reed Shallows, Lantern Deep, Moon Rocks.',
    'Time drifts from afternoon to dusk to night; species keep hours.',
    'Sell nothing by hand — every catch pays coins into the shop (L).',
    'Find all twelve species, including the one under the moon.',
  ];
  lines.forEach((line, i) => text(ctx, line, 640, 252 + i * 36, 22, '#e8f2f8', 'center'));
}

export function draw(ctx, S, t) {
  ctx.clearRect(0, 0, W, H);
  drawSky(ctx, S, t);
  drawWater(ctx, S, t);
  drawLine(ctx, S, t);
  drawDock(ctx, S, t);
  drawHud(ctx, S);
  drawMeters(ctx, S);
  if (S.mode === 'caught') drawCatchCard(ctx, S);
  if (S.overlay === 'log') drawLogShop(ctx, S);
  if (S.overlay === 'help') drawHelp(ctx);
  if (S.muted) text(ctx, 'sound off', 1228, 770, 17, 'rgba(255,233,189,.8)', 'right');
}
