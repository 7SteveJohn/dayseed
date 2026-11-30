// Dayseed — tuning numbers for the whole game. One place, every value named.
// Time is in seconds; distances in world pixels; the island is 2400 x 1800.
export const WORLD = { width: 2400, height: 1800, islandX: 1200, islandY: 900, islandRX: 1020, islandRY: 720 };

export const DAY = {
  dayLength: 75, // bright gathering hours
  duskLength: 15, // sky splits orange and violet, beasts stir
  nightLength: 60, // the ink tide comes in
  dawnLength: 10, // pink-gold morning, night is scored
  get cycle() { return this.dayLength + this.duskLength + this.nightLength + this.dawnLength; },
  nightsToWin: 3,
};

export const PLAYER = {
  radius: 16,
  speed: 190,
  maxHp: 100,
  maxHunger: 100,
  hungerDrainPerSec: 0.55, // about three minutes of daylight per full belly
  starveDamagePerSec: 2,
  gatherRange: 52,
  swingRange: 58,
  swingCooldown: 0.45,
  axeDamage: 12,
};

export const FOOD = { berryHunger: 26 };

export const GATHER = {
  berryBushYield: 2,
  deadwoodYield: 2,
  flintYield: 1,
  sunflowerYield: 2,
  treeChops: 3,
  treeWoodYield: 3,
};

export const CRAFT = {
  axeBranch: 1, axeFlint: 1, // one branch + one flint makes the axe
  barricadeWood: 2, barricadeBranch: 1,
  lampLightseed: 3, // three lightseeds raise one lamp
  lampRefuelLightseed: 1,
};

export const BUILD = {
  barricadeHp: 40,
  lampHp: 24,
  lampLightRadius: 170,
  lampFuelPerNight: 1,
  minSpacing: 70, // buildings keep this far apart
  maxFromCamp: 420, // and this far from the camp fire
};

export const BEAST = {
  baseHp: 30,
  baseSpeed: 58,
  speedPerNight: 6,
  attackRange: 34,
  attackDamage: 8,
  attackCooldown: 1.0,
  chewDamage: 6, // per bite on a lamp or barricade
  lightSlow: 0.55, // beasts drag their feet inside lamplight
  spawnPerNight: (night) => Math.min(1 + night, 5),
};

// Fixed seed, so a screenshot staged today is the same one staged tomorrow.
export const SHOT_SEED = 20261201;

export const COLORS = {
  sand: '#e9c96e', sandDark: '#d9b45c', sandLight: '#f4dc96',
  ink: '#171423', inkSea: '#12101e', inkSoft: '#221e33',
  teal: '#2e7f7a', tealLight: '#5fb3a4', tealDark: '#1d5a56',
  coral: '#e4574a', coralDark: '#b23a30',
  lamp: '#ffe066', lampCore: '#fff3b0',
  berry: '#d63d5c', flint: '#8a8f98', wood: '#8a5a2b', branch: '#6b4a26',
  cloak: '#f7f3e8', cloakShade: '#d8d2bd',
  skyDay: '#ffe9a8', skyDusk: '#ff9d6b', skyNight: '#141126', skyDawn: '#ffc2a1',
};
