// The Emberlake fish catalogue: every species the lake can give up, where it
// lives, how hard it fights, and what the shop pays for it. Prices are coins
// per kilogram; a catch is worth price * weight, rounded, with a rarity bonus.

export const RARITY_NAMES = ['Common', 'Uncommon', 'Rare', 'Epic', 'Legendary'];
export const RARITY_COLORS = ['#cfe3d8', '#7fd08c', '#57b6e8', '#c792ea', '#ffc94d'];

export const SPECIES = [
  { id: 'minnow',   name: 'Silver Minnow',   rarity: 0, minKg: 0.1, maxKg: 0.5, pricePerKg: 14,  depth: 0.15, fight: 0.25, color: '#b9cdd6', belly: '#eef6f8', fin: '#7d9aa8' },
  { id: 'perch',    name: 'Reed Perch',      rarity: 0, minKg: 0.3, maxKg: 1.4, pricePerKg: 22,  depth: 0.35, fight: 0.45, color: '#7fae5a', belly: '#e8e3b0', fin: '#d98a3d' },
  { id: 'bluegill', name: 'Dusk Bluegill',   rarity: 0, minKg: 0.2, maxKg: 0.9, pricePerKg: 26,  depth: 0.3,  fight: 0.4,  color: '#4d7fa8', belly: '#f2c879', fin: '#33566e' },
  { id: 'trout',    name: 'Ember Trout',     rarity: 1, minKg: 0.6, maxKg: 2.6, pricePerKg: 44,  depth: 0.5,  fight: 0.7,  color: '#c96f4a', belly: '#f6e3c8', fin: '#8a4630' },
  { id: 'catfish',  name: 'Mudwhisker',      rarity: 1, minKg: 1.2, maxKg: 5.5, pricePerKg: 38,  depth: 0.9,  fight: 0.85, color: '#5d5a72', belly: '#b9b4c9', fin: '#3c3a4d' },
  { id: 'pike',     name: 'Glass Pike',      rarity: 2, minKg: 1.0, maxKg: 4.2, pricePerKg: 72,  depth: 0.55, fight: 1.0,  color: '#6fae9e', belly: '#e6f2e4', fin: '#3f7a6a' },
  { id: 'koi',      name: 'Lantern Koi',     rarity: 2, minKg: 0.8, maxKg: 3.0, pricePerKg: 96,  depth: 0.4,  fight: 0.65, color: '#f0f0ea', belly: '#ffffff', fin: '#e4572e' },
  { id: 'sturgeon', name: 'Old Sturgeon',    rarity: 3, minKg: 4.0, maxKg: 11.0, pricePerKg: 88, depth: 0.95, fight: 1.35, color: '#6b7280', belly: '#d1d5db', fin: '#454b54' },
  { id: 'moonfin',  name: 'Moonfin',         rarity: 3, minKg: 0.5, maxKg: 1.8, pricePerKg: 210, depth: 0.25, fight: 0.9,  color: '#8ea7e8', belly: '#eef2ff', fin: '#5b74c9' },
  { id: 'emberwyrm', name: 'Emberwyrm',      rarity: 4, minKg: 2.5, maxKg: 6.5, pricePerKg: 340, depth: 0.8,  fight: 1.6,  color: '#b33a2b', belly: '#ffd9a0', fin: '#7a1f16' },
];

/** Deterministic small RNG so screenshot scenes and seeded days repeat. */
export function makeRng(seed) {
  let state = (seed >>> 0) || 1;
  return function nextRandom() {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

/**
 * Pick the species that takes the bait. `castDepth` is 0 at the surface and 1
 * at the lake bed (long casts fish deeper), `lureLevel` widens the rare tail,
 * and dawn/dusk (dayPhase near 0 or 1) favour the glamorous species.
 */
export function pickSpecies(rng, castDepth, lureLevel, dayPhase) {
  const glamour = 1 + 0.9 * Math.pow(Math.abs(dayPhase - 0.5) * 2, 2);
  let total = 0;
  const weights = SPECIES.map((species) => {
    const depthFit = Math.exp(-Math.pow(species.depth - castDepth, 2) * 5);
    const rarityWeight = Math.pow(0.42, species.rarity) * (1 + lureLevel * 0.35 * species.rarity);
    const weight = depthFit * rarityWeight * (species.rarity >= 2 ? glamour : 1);
    total += weight;
    return weight;
  });
  let roll = rng() * total;
  for (let i = 0; i < SPECIES.length; i += 1) {
    roll -= weights[i];
    if (roll <= 0) return SPECIES[i];
  }
  return SPECIES[0];
}

/** Roll a caught fish: weight skewed small, value from price and rarity. */
export function rollCatch(rng, species) {
  const skew = Math.pow(rng(), 1.6);
  const kg = species.minKg + skew * (species.maxKg - species.minKg);
  const value = Math.max(2, Math.round(kg * species.pricePerKg * (1 + species.rarity * 0.18)));
  return { species, kg: Math.round(kg * 10) / 10, value };
}

/** Shop upgrades, bought with coins from sold catches. */
export const UPGRADES = [
  { id: 'rod',  key: '1', name: 'Willow Rod',    blurb: 'Reel 25% faster',        baseCost: 60 },
  { id: 'lure', key: '2', name: 'Firefly Lure',  blurb: 'Rarer fish bite',        baseCost: 80 },
  { id: 'line', key: '3', name: 'Silk Line',     blurb: 'Tension forgives more',  baseCost: 70 },
];

export function upgradeCost(upgrade, level) {
  return Math.round(upgrade.baseCost * Math.pow(1.9, level));
}
