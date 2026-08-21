export interface RocketRank {
  level: number;
  name: string;
}

const RANKS: RocketRank[] = [
  { level: 1, name: 'Explorer' },
  { level: 5, name: 'Voyager' },
  { level: 10, name: 'Pioneer' },
  { level: 20, name: 'Orbiter' },
  { level: 50, name: 'Deep Space' },
  { level: 100, name: 'Legendary' },
];

export function xpForLevel(level: number): number {
  // Gentle curve: level N requires 100 * N(N+1)/2 cumulative-ish XP
  return Math.round(150 * level * (1 + level * 0.12));
}

export function levelFromXp(xp: number): { level: number; xpIntoLevel: number; xpForNext: number } {
  let level = 1;
  let cumulative = 0;
  while (cumulative + xpForLevel(level) <= xp) {
    cumulative += xpForLevel(level);
    level += 1;
  }
  return { level, xpIntoLevel: xp - cumulative, xpForNext: xpForLevel(level) };
}

export function rankForLevel(level: number): RocketRank {
  let current = RANKS[0];
  for (const r of RANKS) {
    if (level >= r.level) current = r;
  }
  return current;
}

export const XP = {
  TASK_COMPLETE: 10,
  FOCUS_SESSION: 15,
  MISSION_COMPLETE: 50,
  PERFECT_DAY: 100,
  MILESTONE: 250,
};

// Named launch-sequence stage labels, evenly distributed across N objectives.
const STAGE_NAMES = ['Ignition', 'Engine Start', 'Liftoff', 'Orbit', 'Destination'];

export function stagesForObjectiveCount(count: number): string[] {
  if (count <= 0) return [];
  if (count <= STAGE_NAMES.length) {
    // map directly, biasing toward using Ignition first and Destination last
    if (count === 1) return ['Destination'];
    const first = STAGE_NAMES[0];
    const last = STAGE_NAMES[STAGE_NAMES.length - 1];
    const middleCount = count - 2;
    const middle = STAGE_NAMES.slice(1, STAGE_NAMES.length - 1).slice(0, Math.max(0, middleCount));
    const stages = [first, ...middle, last];
    while (stages.length < count) stages.splice(stages.length - 1, 0, 'Ascent');
    return stages.slice(0, count);
  }
  // more objectives than named stages: generate generic milestone labels between the two anchors
  const stages: string[] = [STAGE_NAMES[0]];
  for (let i = 1; i < count - 1; i++) {
    stages.push(`Milestone ${i}`);
  }
  stages.push(STAGE_NAMES[STAGE_NAMES.length - 1]);
  return stages;
}
