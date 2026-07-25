import { describe, expect, it } from 'vitest';
import { REMAINING_LEVELS, starsForAttempts } from '../../src/levels/DiscoveryLevels';

describe('remaining level definitions', () => {
  it('defines every remaining map level exactly once', () => {
    expect(REMAINING_LEVELS.map((level) => level.id)).toEqual([
      '2-1',
      '2-2',
      '2-3',
      '3-1',
      '3-2',
    ]);
    expect(new Set(REMAINING_LEVELS.map((level) => level.sceneKey)).size).toBe(5);
  });

  it('gives each level one complete learning loop', () => {
    for (const level of REMAINING_LEVELS) {
      expect(level.choices).toHaveLength(3);
      expect(level.discovery.length).toBeGreaterThan(10);
      expect(level.why.length).toBeGreaterThan(10);
      expect(level.deepDive.length).toBeGreaterThan(10);
      expect(level.predictionPrompt.length).toBeGreaterThan(10);
      expect(new Set(level.choices.map((choice) => choice.predictionLabel)).size).toBe(3);
      expect(level.starGoals).toHaveLength(3);
      expect(level.starGoals.every((goal) => goal.length >= 6)).toBe(true);
      if (level.completionMode === 'success-choice') {
        expect(level.choices.filter((choice) => choice.outcome === 'success')).toHaveLength(1);
      }
    }
  });

  it('awards exploration efficiency stars without testing memory', () => {
    expect(starsForAttempts(3, 3, 3)).toBe(3);
    expect(starsForAttempts(4, 3, 3)).toBe(2);
    expect(starsForAttempts(6, 3, 3)).toBe(1);
    expect(starsForAttempts(2, 1, 3)).toBe(2);
    expect(starsForAttempts(5, 2, 3)).toBe(1);
  });
});
