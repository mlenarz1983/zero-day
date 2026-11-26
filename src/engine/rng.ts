// Deterministic Mulberry32 PRNG + Shareable 6-letter Trail Seeds ("CLASS OF '26")

const SEED_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateTrailSeed(): string {
  let out = '';
  for (let i = 0; i < 6; i++) {
    out += SEED_ALPHABET[Math.floor(Math.random() * SEED_ALPHABET.length)];
  }
  return out;
}

export function normalizeSeed(raw: string): string {
  const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
  return cleaned.length >= 4 ? cleaned : generateTrailSeed();
}

export function hashSeedToInt(seed: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Pure steppable PRNG: takes current state, returns [nextFloat (0..1), nextState].
 * Storing rngState inside RunState guarantees 100% deterministic save/reload + shared seeds!
 */
export function nextRandom(state: number): [number, number] {
  let t = (state + 0x6d2b79f5) | 0;
  const nextState = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  const floatVal = ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  return [floatVal, nextState];
}

export function pickFrom<T>(arr: readonly T[], state: number): [T, number] {
  const [r, nextState] = nextRandom(state);
  const idx = Math.floor(r * arr.length);
  return [arr[Math.min(idx, arr.length - 1)], nextState];
}
