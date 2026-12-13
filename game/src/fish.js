// The twelve fish of Lantern Tide. Each species favours a spot and a time of
// day, fights with its own temperament, and is drawn from its own palette so
// the catch card and the dex read at a glance.
export const SPOTS = [
  { id: 'reeds', name: 'Reed Shallows', key: '1', depth: 'shallow', tint: '#2e7d6b' },
  { id: 'lantern', name: 'Lantern Deep', key: '2', depth: 'deep', tint: '#274b8f' },
  { id: 'rocks', name: 'Moon Rocks', key: '3', depth: 'rocky', tint: '#5b4a8a' },
];

export const FISH = [
  { id: 'minnow', name: 'Ember Minnow', spot: 'reeds', time: 'dusk', rarity: 1, kg: [0.05, 0.3], coins: 4, fight: 0.35, body: '#f2a65a', fin: '#c96f2e', belly: '#ffe3b3', pattern: 'stripe' },
  { id: 'perch', name: 'Reed Perch', spot: 'reeds', time: 'day', rarity: 1, kg: [0.3, 1.1], coins: 9, fight: 0.5, body: '#7fb069', fin: '#4c7a3f', belly: '#e9f5c9', pattern: 'bars' },
  { id: 'gudgeon', name: 'Pale Gudgeon', spot: 'reeds', time: 'night', rarity: 2, kg: [0.1, 0.5], coins: 14, fight: 0.45, body: '#cfd8dc', fin: '#90a4ae', belly: '#ffffff', pattern: 'spots' },
  { id: 'carp', name: 'Lantern Carp', spot: 'lantern', time: 'dusk', rarity: 2, kg: [1.2, 4.5], coins: 26, fight: 0.75, body: '#e8b34b', fin: '#b97e1e', belly: '#fff0c2', pattern: 'scales' },
  { id: 'bream', name: 'Dusk Bream', spot: 'lantern', time: 'dusk', rarity: 1, kg: [0.6, 2.2], coins: 16, fight: 0.6, body: '#a8b8c8', fin: '#6d8299', belly: '#eef4f8', pattern: 'plain' },
  { id: 'catfish', name: 'Whisker Catfish', spot: 'lantern', time: 'night', rarity: 3, kg: [2.5, 8.0], coins: 55, fight: 1.0, body: '#5d6d7e', fin: '#3d4a57', belly: '#c9d4dd', pattern: 'whiskers' },
  { id: 'eel', name: 'Glass Eel', spot: 'lantern', time: 'night', rarity: 3, kg: [0.4, 1.6], coins: 48, fight: 0.9, body: '#bfe8e2', fin: '#6fb7ad', belly: '#f2fffc', pattern: 'eel' },
  { id: 'trout', name: 'Moon Trout', spot: 'rocks', time: 'night', rarity: 3, kg: [0.8, 3.0], coins: 52, fight: 1.05, body: '#8ecae6', fin: '#457b9d', belly: '#f1faee', pattern: 'spots' },
  { id: 'pike', name: 'Rock Pike', spot: 'rocks', time: 'day', rarity: 2, kg: [1.5, 5.5], coins: 38, fight: 0.95, body: '#6a994e', fin: '#386641', belly: '#dde5b6', pattern: 'pike' },
  { id: 'koi', name: 'Paper Koi', spot: 'reeds', time: 'dusk', rarity: 4, kg: [0.9, 2.8], coins: 120, fight: 0.85, body: '#faf3e3', fin: '#e4572e', belly: '#ffffff', pattern: 'koi' },
  { id: 'sturgeon', name: 'Old Sturgeon', spot: 'lantern', time: 'night', rarity: 4, kg: [6.0, 16.0], coins: 180, fight: 1.3, body: '#7d8597', fin: '#4a4e69', belly: '#d8dbe2', pattern: 'plates' },
  { id: 'moonfish', name: 'The Moonfish', spot: 'rocks', time: 'night', rarity: 5, kg: [3.0, 7.0], coins: 400, fight: 1.45, body: '#f4f1de', fin: '#e07a5f', belly: '#ffffff', pattern: 'moon' },
];

export function pickFish(spotId, phase, lureLevel, rand) {
  const pool = FISH.map((f) => {
    let w = [0, 34, 20, 10, 4, 1.2][f.rarity];
    if (f.spot === spotId) w *= 3.2; else w *= 0.35;
    if (f.time === phase) w *= 2.4; else w *= 0.55;
    if (f.rarity >= 3) w *= 1 + lureLevel * 0.45;
    return { f, w };
  });
  let total = pool.reduce((s, p) => s + p.w, 0);
  let roll = rand() * total;
  for (const p of pool) { roll -= p.w; if (roll <= 0) return p.f; }
  return pool[0].f;
}

export function rollWeight(fish, rand) {
  const t = Math.pow(rand(), 1.6);
  return fish.kg[0] + (fish.kg[1] - fish.kg[0]) * t;
}
