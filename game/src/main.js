// Lantern Tide — game state and rules. Cast with a charged throw, read the
// bobber, strike on the plunge, then land the fish by holding tension in
// the safe zone while it runs and tires. Spots, time of day and tackle all
// change what bites.
import { FISH, SPOTS, pickFish, rollWeight } from './fish.js';
import { draw, ROD_TIP, SHOP, shopPrice } from './render.js';
import { ensureAudio, toggleMute, sfx } from './audio.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const hint = document.getElementById('hint');
const SAVE_KEY = 'lantern-tide-save-v1';

const S = {
  mode: 'idle', // idle | charging | casting | waiting | bite | reeling | caught
  overlay: null, // log | help
  spot: 'lantern',
  phase: 'dusk',
  phaseClock: 0,
  power: 0,
  powerDir: 1,
  bobber: { x: 860, y: 540 },
  castFrom: null,
  castT: 0,
  castTarget: null,
  biteTimer: 0,
  nibbleTimer: 0,
  biteWindow: 0,
  hooked: null,
  hookedKg: 0,
  distance: 0,
  tension: 0,
  stamina: 1,
  fishRunning: false,
  runTimer: 0,
  fishPos: { x: 860, y: 580, angle: 0, dir: 1 },
  splashes: [],
  ambient: [],
  message: 'A calm dusk on the lake. Charge a cast when ready.',
  messageTimer: 0,
  coins: 30,
  caughtToday: 0,
  earnedToday: 0,
  bestKg: 0,
  dex: {},
  gear: { rod: 0, line: 0, lure: 0, lantern: 0 },
  muted: false,
  holding: false,
  clickQueued: false,
};

for (let i = 0; i < 7; i++) {
  S.ambient.push({
    x: 560 + Math.random() * 680,
    y: 500 + Math.random() * 260,
    size: 0.35 + Math.random() * 0.5,
    dir: Math.random() < 0.5 ? -1 : 1,
    speed: 12 + Math.random() * 26,
  });
}

function save() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify({
      coins: S.coins, dex: S.dex, gear: S.gear, bestKg: S.bestKg,
    }));
  } catch { /* private mode: play on without saving */ }
}

function load() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return;
    const data = JSON.parse(raw);
    if (typeof data.coins === 'number') S.coins = data.coins;
    if (data.dex) S.dex = data.dex;
    if (data.gear) Object.assign(S.gear, data.gear);
    if (typeof data.bestKg === 'number') S.bestKg = data.bestKg;
  } catch { /* a corrupt save never blocks the lake */ }
}

function say(message, seconds = 4) {
  S.message = message;
  S.messageTimer = seconds;
}

function lineZone() {
  const widen = S.gear.line * 0.055;
  return [Math.max(0.08, 0.30 - widen), Math.min(0.95, 0.78 + widen)];
}
Object.defineProperty(S, 'lineZone', { get: lineZone });

function startCharge() {
  if (S.overlay) return;
  if (S.mode === 'idle' || S.mode === 'caught') {
    S.mode = 'charging';
    S.power = 0;
    S.powerDir = 1;
    say('Charging… release in the green for deep water.', 2);
  } else if (S.mode === 'waiting') {
    // Reeling in early to recast is always allowed.
    S.mode = 'idle';
    say('Reeled in. Cast again when ready.');
  } else if (S.mode === 'bite') {
    strike();
  }
}

function releaseCast() {
  if (S.mode !== 'charging') return;
  const sweet = S.power >= 0.55 && S.power <= 0.85;
  const reach = 430 + S.power * 560 + S.gear.rod * 55;
  const targetX = Math.min(1210, ROD_TIP.x + reach);
  const targetY = 500 + S.power * 150 + (sweet ? 46 : 0);
  S.castFrom = { x: ROD_TIP.x, y: ROD_TIP.y };
  S.castTarget = { x: targetX, y: targetY, sweet };
  S.castT = 0;
  S.mode = 'casting';
  sfx.cast();
  say(sweet ? 'A lovely cast into deep water…' : 'Cast away…');
}

function landCast() {
  S.bobber = { x: S.castTarget.x, y: S.castTarget.y };
  S.mode = 'waiting';
  const lanternBonus = S.phase === 'night' ? S.gear.lantern * 0.7 : 0;
  const sweetBonus = S.castTarget.sweet ? 0.8 : 0;
  S.biteTimer = Math.max(1.6, 3.2 + Math.random() * 5.5 - lanternBonus - sweetBonus);
  S.nibbleTimer = 0.9 + Math.random() * 1.4;
  sfx.plop();
  splash(S.bobber.x, S.bobber.y, 26);
}

function splash(x, y, r) {
  S.splashes.push({ x, y: y + 4, r: r * 0.4, life: 0.9 });
}

function strike() {
  const fish = pickFish(S.spot, S.phase, S.gear.lure, Math.random);
  S.hooked = fish;
  S.hookedKg = rollWeight(fish, Math.random);
  S.distance = 9 + S.power * 9 + fish.fight * 3;
  S.tension = 0.45;
  S.stamina = 1;
  S.fishRunning = false;
  S.runTimer = 1.6 + Math.random() * 2;
  S.fishPos = { x: S.bobber.x, y: S.bobber.y + 42, angle: 0, dir: 1 };
  S.mode = 'reeling';
  sfx.hook();
  splash(S.bobber.x, S.bobber.y, 54);
  say(`Hooked! Something ${fish.fight > 1 ? 'strong' : 'lively'} is on the line.`, 3);
}

function loseFish(reason) {
  S.mode = 'idle';
  S.hooked = null;
  if (reason === 'snap') { sfx.snap(); say('The line snapped! Ease off when it runs.'); }
  else { sfx.splash(); say('It shook free in the slack. Keep the tension up.'); }
  splash(S.fishPos.x, S.fishPos.y - 30, 60);
}

function landFish() {
  const fish = S.hooked;
  const kg = S.hookedKg;
  const coins = Math.max(2, Math.round(fish.coins * (0.55 + kg / fish.kg[1])));
  const isNew = !S.dex[fish.id];
  const rec = S.dex[fish.id] || { count: 0, best: 0 };
  rec.count += 1;
  rec.best = Math.max(rec.best, kg);
  S.dex[fish.id] = rec;
  S.coins += coins;
  S.caughtToday += 1;
  S.earnedToday += coins;
  S.bestKg = Math.max(S.bestKg, kg);
  S.lastCatch = {
    fish, kg, coins, isNew,
    note: isNew ? `Species ${Object.keys(S.dex).length} of 12 in the log.` :
      kg >= rec.best ? 'Your heaviest of its kind yet.' : 'Into the bucket it goes.',
  };
  S.mode = 'caught';
  S.hooked = null;
  sfx.caught(fish.rarity);
  setTimeout(() => sfx.coin(), 420);
  say(`${fish.name} landed — ${kg.toFixed(2)} kg, ${coins} coins. Cast again, or press L.`, 6);
  save();
}

function buy(index) {
  const item = SHOP[index];
  if (!item) return;
  const price = shopPrice(S, item);
  if (S.gear[item.id] >= 3) { say(`${item.name} is already the best on the lake.`); sfx.denied(); return; }
  if (S.coins < price) { say(`Not enough coins for ${item.name} (${price}).`); sfx.denied(); return; }
  S.coins -= price;
  S.gear[item.id] += 1;
  sfx.coin();
  say(`${item.name} upgraded to level ${S.gear[item.id]}.`);
  save();
}

function setSpot(id) {
  if (S.mode === 'reeling' || S.mode === 'casting') return;
  S.spot = id;
  S.mode = 'idle';
  const spot = SPOTS.find((s) => s.id === id);
  say(`${spot.name}: ${spot.depth} water. ${spotHint(id)}`);
}

function spotHint(id) {
  if (id === 'reeds') return 'Perch by day, paper koi at dusk.';
  if (id === 'lantern') return 'Carp at dusk, catfish after dark.';
  return 'Pike by day; something silver owns the night.';
}

function advancePhase(dt) {
  S.phaseClock += dt;
  if (S.phaseClock < 150) return;
  S.phaseClock = 0;
  S.phase = S.phase === 'day' ? 'dusk' : S.phase === 'dusk' ? 'night' : 'day';
  say(S.phase === 'night' ? 'Night falls. Lanterns lit, rare things stir.' :
    S.phase === 'dusk' ? 'Dusk again — the golden hour for carp and koi.' :
    'Morning light. Perch and pike wake up.', 5);
}

let reelClickTimer = 0;
function update(dt, t) {
  advancePhase(dt);
  if (S.messageTimer > 0) { S.messageTimer -= dt; if (S.messageTimer <= 0) S.message = ''; }
  for (const f of S.ambient) {
    f.x += f.dir * f.speed * dt;
    if (f.x > 1300) { f.x = 1300; f.dir = -1; }
    if (f.x < 520) { f.x = 520; f.dir = 1; }
  }
  S.splashes = S.splashes.filter((s) => (s.life -= dt * 1.4) > 0 && (s.r += dt * 90) < 190);

  if (S.mode === 'charging') {
    S.power += S.powerDir * dt * 0.85;
    if (S.power >= 1) { S.power = 1; S.powerDir = -1; }
    if (S.power <= 0) { S.power = 0; S.powerDir = 1; }
  } else if (S.mode === 'casting') {
    S.castT += dt * 1.7;
    const k = Math.min(1, S.castT);
    const { x: x0, y: y0 } = S.castFrom;
    const { x: x1, y: y1 } = S.castTarget;
    S.bobber.x = x0 + (x1 - x0) * k;
    S.bobber.y = y0 + (y1 - y0) * k - Math.sin(k * Math.PI) * 190;
    if (k >= 1) landCast();
  } else if (S.mode === 'waiting') {
    S.biteTimer -= dt;
    S.nibbleTimer -= dt;
    if (S.nibbleTimer <= 0 && S.biteTimer > 0.7) {
      S.nibbleTimer = 1 + Math.random() * 1.8;
      sfx.nibble();
      splash(S.bobber.x, S.bobber.y, 18);
      say('A nibble… wait for the plunge.', 1.6);
    }
    if (S.biteTimer <= 0) {
      S.mode = 'bite';
      S.biteWindow = 0.95 + S.gear.lantern * 0.08;
      sfx.bite();
      splash(S.bobber.x, S.bobber.y, 46);
      say('Bite! Strike now!', 1.4);
    }
  } else if (S.mode === 'bite') {
    S.biteWindow -= dt;
    if (S.biteWindow <= 0) {
      S.mode = 'waiting';
      S.biteTimer = 2.5 + Math.random() * 4;
      say('Too slow — it spat the lure. Wait for another.');
    }
  } else if (S.mode === 'reeling') {
    updateReel(dt, t);
  }
}

function updateReel(dt, t) {
  const fish = S.hooked;
  S.runTimer -= dt;
  if (S.runTimer <= 0) {
    S.fishRunning = !S.fishRunning && S.stamina > 0.25;
    S.runTimer = S.fishRunning ? 0.9 + Math.random() * 1.1 : 1.5 + Math.random() * 2.2;
    if (S.fishRunning) { sfx.splash(); splash(S.fishPos.x, S.fishPos.y - 26, 70); }
  }
  const pull = fish.fight * (S.fishRunning ? 0.55 : 0.16) * (0.45 + S.stamina * 0.75);
  if (S.holding) {
    S.tension += dt * (0.52 + pull);
    reelClickTimer -= dt;
    if (reelClickTimer <= 0) { reelClickTimer = 0.07; sfx.reelClick(); }
  } else {
    S.tension -= dt * 0.62;
  }
  S.tension = Math.max(0, S.tension);
  const [lo, hi] = lineZone();
  if (S.tension >= 1.12) return loseFish('snap');
  if (S.tension <= 0.02 && !S.holding) {
    S.slackTime = (S.slackTime || 0) + dt;
    if (S.slackTime > 1.5) { S.slackTime = 0; return loseFish('slack'); }
  } else S.slackTime = 0;

  if (S.holding && S.tension >= lo && S.tension <= hi) {
    S.distance -= dt * (2.6 - fish.fight * 0.7);
    S.stamina = Math.max(0, S.stamina - dt * 0.16);
  } else if (S.fishRunning) {
    S.distance += dt * 1.15 * fish.fight;
    S.stamina = Math.max(0, S.stamina - dt * 0.10);
  }
  S.distance = Math.min(26, S.distance);
  // The fish thrashes nearer as the distance closes.
  const near = 1 - Math.min(1, S.distance / 22);
  S.fishPos.x = S.bobber.x - near * (S.bobber.x - 520) + Math.sin(t * 0.006) * 26;
  S.fishPos.y = 600 - near * 46 + Math.sin(t * 0.009) * 17;
  S.fishPos.angle = Math.sin(t * 0.011) * 0.42;
  S.fishPos.dir = Math.cos(t * 0.006) >= 0 ? 1 : -1;
  if (Math.random() < dt * 2.2) splash(S.fishPos.x, S.fishPos.y - 24, 44);
  if (S.distance <= 0) landFish();
}

function press() {
  ensureAudio();
  S.holding = true;
  if (S.overlay) return;
  startCharge();
}

function release() {
  S.holding = false;
  if (S.mode === 'charging') releaseCast();
}

window.addEventListener('keydown', (e) => {
  if (e.repeat) return;
  const key = e.key.toLowerCase();
  if (key === ' ' || key === 'enter') { e.preventDefault(); press(); }
  else if (key === '1' || key === '2' || key === '3') {
    if (S.overlay === 'log') return;
    setSpot(SPOTS[Number(key) - 1].id);
  } else if (['4', '5', '6', '7'].includes(key)) {
    if (S.overlay === 'log') buy(Number(key) - 4);
  } else if (key === 'l' || key === 'tab') {
    e.preventDefault();
    S.overlay = S.overlay === 'log' ? null : 'log';
  } else if (key === 'h') S.overlay = S.overlay === 'help' ? null : 'help';
  else if (key === 'escape') S.overlay = null;
  else if (key === 'm') { ensureAudio(); S.muted = toggleMute(); }
});
window.addEventListener('keyup', (e) => {
  if (e.key === ' ' || e.key === 'Enter') release();
});
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
window.addEventListener('pointerup', release);

// Screenshot staging: ?shot=waiting|reeling|caught|log arranges a real,
// reachable scene so the maker's screenshots show the game mid-play.
function stageShot(name) {
  S.coins = 148;
  S.caughtToday = 6;
  S.earnedToday = 132;
  S.bestKg = 3.84;
  S.gear = { rod: 1, line: 1, lure: 1, lantern: 1 };
  for (const id of ['minnow', 'perch', 'carp', 'bream', 'pike', 'trout']) {
    S.dex[id] = { count: 2, best: 1.4 };
  }
  S.dex.carp = { count: 3, best: 3.84 };
  if (name === 'waiting') {
    S.mode = 'waiting';
    S.bobber = { x: 920, y: 596 };
    S.biteTimer = 999;
    say('Lantern Deep at dusk — carp rise to the glow.', 999);
  } else if (name === 'reeling') {
    S.mode = 'reeling';
    S.hooked = FISH.find((f) => f.id === 'carp');
    S.hookedKg = 3.84;
    S.bobber = { x: 900, y: 560 };
    S.fishPos = { x: 830, y: 574, angle: -0.24, dir: 1 };
    S.tension = 0.62;
    S.distance = 6.4;
    S.fishRunning = true;
    say('Hooked! A heavy Lantern Carp is running.', 999);
  } else if (name === 'caught') {
    S.mode = 'caught';
    S.bobber = { x: 880, y: 580 };
    S.lastCatch = {
      fish: FISH.find((f) => f.id === 'koi'), kg: 2.31, coins: 96, isNew: true,
      note: 'Species 7 of 12 in the log.',
    };
    say('Paper Koi landed — 2.31 kg, 96 coins.', 999);
  } else if (name === 'log') {
    S.overlay = 'log';
    S.mode = 'idle';
    say('', 0);
  }
  hint.style.display = 'none';
}

load();
const shot = new URLSearchParams(location.search).get('shot');
if (shot) stageShot(shot);

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt, now);
  else {
    for (const f of S.ambient) { f.x += f.dir * f.speed * dt; if (f.x > 1300) f.dir = -1; if (f.x < 520) f.dir = 1; }
  }
  draw(ctx, S, now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
