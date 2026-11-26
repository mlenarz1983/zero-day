import type { PassportRecord, RegisterNote, RunState, TrailId } from '../types/game';

const SAVES_KEY = 'zero-day:saves:v1';
const REGISTER_KEY = 'zero-day:register:v1';
const PASSPORT_KEY = 'zero-day:passport:v1';
const MAX_SAVES = 4;

function safeRead<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWrite(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Storage quota or private browsing mode
  }
}

// --- Save Slots (Multiple Concurrent Auto-Saved Hikes) ---

export function listSavedRuns(): RunState[] {
  const saves = safeRead<RunState[]>(SAVES_KEY, []);
  return saves.sort((a, b) => b.updatedAt - a.updatedAt);
}

export function saveRun(run: RunState): RunState[] {
  const existing = listSavedRuns().filter((s) => s.id !== run.id);
  const updated: RunState = { ...run, updatedAt: Date.now() };
  const next = [updated, ...existing].slice(0, MAX_SAVES);
  safeWrite(SAVES_KEY, next);
  return next;
}

export function deleteSavedRun(runId: string): RunState[] {
  const next = listSavedRuns().filter((s) => s.id !== runId);
  safeWrite(SAVES_KEY, next);
  return next;
}

// --- Local Shelter Register (Notes & Epitaphs Left by Your Past Runs) ---

const SEEDED_REGISTER_NOTES: RegisterNote[] = [
  {
    id: 'seed-at-1',
    trailId: 'at',
    waypointId: 'at-neel',
    waypointName: 'Neel Gap / Mountain Crossings',
    trailName: 'Grandma G. Fan',
    seed: 'GA1955',
    day: 4,
    status: 'passing',
    message: 'Mailed home 4 lbs of "just in case" gear. Hang your boots in the tree only if you quit.',
    createdAt: 1700000001000,
  },
  {
    id: 'seed-pct-1',
    trailId: 'pct',
    waypointId: 'pct-km',
    waypointName: 'Kennedy Meadows South',
    trailName: 'Posthole Pete',
    seed: 'SIERRA',
    day: 46,
    status: 'passing',
    message: 'Clapped in at the General Store. Grabbed my bear can & microspikes. Snow is deep on Forester.',
    createdAt: 1700000002000,
  },
  {
    id: 'seed-shikoku-1',
    trailId: 'shikoku',
    waypointId: 'sh-12',
    waypointName: 'Temple #12 Shōsan-ji',
    trailName: 'Dōgyō Ninin',
    seed: 'HENRO8',
    day: 5,
    status: 'passing',
    message: 'First henro-korogashi humbled my knees. An obaachan gave me two mikan oranges at the trailhead.',
    createdAt: 1700000003000,
  },
  {
    id: 'seed-ta-1',
    trailId: 'te-araroa',
    waypointId: 'ta-nelson',
    waypointName: 'Blue Lake Hut (Nelson Lakes)',
    trailName: 'Soggy Gaiters',
    seed: 'KIWITA',
    day: 68,
    status: 'passing',
    message: 'Waited 18 hours for the Wairau to drop. Best decision of the South Island. Sandflies fierce.',
    createdAt: 1700000004000,
  },
];

export function listRegisterNotes(trailId?: TrailId): RegisterNote[] {
  const stored = safeRead<RegisterNote[]>(REGISTER_KEY, []);
  const all = stored.length > 0 ? stored : SEEDED_REGISTER_NOTES;
  if (!trailId) return all;
  return all.filter((n) => n.trailId === trailId);
}

export function addRegisterNote(note: Omit<RegisterNote, 'id' | 'createdAt'>): RegisterNote[] {
  const existing = listRegisterNotes();
  const full: RegisterNote = {
    ...note,
    id: `reg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    createdAt: Date.now(),
  };
  const next = [full, ...existing].slice(0, 80);
  safeWrite(REGISTER_KEY, next);
  return next;
}

// --- Trail Passport / Stamp Book ---

export function listPassportRecords(): Record<string, PassportRecord> {
  return safeRead<Record<string, PassportRecord>>(PASSPORT_KEY, {});
}

export function recordTrailCompletion(
  trailId: TrailId,
  days: number,
  trailName: string,
  seed: string
): Record<string, PassportRecord> {
  const map = listPassportRecords();
  const prev = map[trailId];
  map[trailId] = {
    trailId,
    completions: (prev?.completions ?? 0) + 1,
    bestDays: prev?.bestDays ? Math.min(prev.bestDays, days) : days,
    lastTrailName: trailName,
    lastSeed: seed,
    stampedAt: Date.now(),
  };
  safeWrite(PASSPORT_KEY, map);
  return map;
}
