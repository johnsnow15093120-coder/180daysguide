import { describe, expect, it } from 'vitest';
import { levelFromXp, rankForLevel, stagesForObjectiveCount, xpForLevel } from './rocket';

describe('rocket progression', () => {
  it('starts at level 1 with 0 xp', () => {
    expect(levelFromXp(0).level).toBe(1);
  });

  it('levels up once enough xp accrues', () => {
    const needed = xpForLevel(1);
    const result = levelFromXp(needed);
    expect(result.level).toBe(2);
    expect(result.xpIntoLevel).toBe(0);
  });

  it('never regresses rank below Explorer', () => {
    expect(rankForLevel(1).name).toBe('Explorer');
  });

  it('assigns Voyager at level 5 and Pioneer at level 10', () => {
    expect(rankForLevel(5).name).toBe('Voyager');
    expect(rankForLevel(10).name).toBe('Pioneer');
  });
});

describe('launch stages', () => {
  it('returns no stages for zero objectives', () => {
    expect(stagesForObjectiveCount(0)).toEqual([]);
  });

  it('returns exactly one stage for a single objective', () => {
    expect(stagesForObjectiveCount(1)).toEqual(['Destination']);
  });

  it('anchors first/last stages and matches count for 3 objectives', () => {
    const stages = stagesForObjectiveCount(3);
    expect(stages).toHaveLength(3);
    expect(stages[0]).toBe('Ignition');
    expect(stages[2]).toBe('Destination');
  });

  it('matches count exactly for large objective counts', () => {
    const stages = stagesForObjectiveCount(9);
    expect(stages).toHaveLength(9);
    expect(stages[0]).toBe('Ignition');
    expect(stages[8]).toBe('Destination');
  });
});
