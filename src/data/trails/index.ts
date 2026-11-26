import type { TrailConfig, TrailId } from '../../types/game';
import { AT_TRAIL } from './at';
import { PCT_TRAIL } from './pct';
import { CDT_TRAIL } from './cdt';
import { TE_ARAROA_TRAIL } from './teAraroa';
import { GHT_TRAIL } from './ght';
import { SHIKOKU_TRAIL } from './shikoku';
import { KUNGSLEDEN_TRAIL } from './kungsleden';

export const ALL_TRAILS: TrailConfig[] = [
  AT_TRAIL,
  PCT_TRAIL,
  CDT_TRAIL,
  TE_ARAROA_TRAIL,
  GHT_TRAIL,
  SHIKOKU_TRAIL,
  KUNGSLEDEN_TRAIL,
];

export const TRAILS_BY_ID: Record<TrailId, TrailConfig> = {
  at: AT_TRAIL,
  pct: PCT_TRAIL,
  cdt: CDT_TRAIL,
  'te-araroa': TE_ARAROA_TRAIL,
  ght: GHT_TRAIL,
  shikoku: SHIKOKU_TRAIL,
  kungsleden: KUNGSLEDEN_TRAIL,
};

export function getTrail(id: TrailId): TrailConfig {
  return TRAILS_BY_ID[id];
}
