import { describe, expect, it } from 'vitest';
import {
  createMapNodes,
  getNextMapNodeDefinition,
  MAP_NODE_DEFINITIONS,
} from '../../src/map/MapNode';
import { LevelRouter, type SceneNavigator } from '../../src/map/LevelRouter';
import { SaveManager, type StorageLike } from '../../src/map/SaveManager';
import { StarManager } from '../../src/map/StarManager';

const memoryStorage = (initialValue?: string): StorageLike & { value: () => string | null } => {
  let currentValue = initialValue ?? null;
  return {
    getItem: () => currentValue,
    setItem: (_key, value) => {
      currentValue = value;
    },
    value: () => currentValue,
  };
};

describe('map progression system', () => {
  it('unlocks only 1-1 for a new player', () => {
    const nodes = createMapNodes({});

    expect(nodes.filter((node) => node.unlocked).map((node) => node.id)).toEqual(['1-1']);
    expect(nodes.every((node) => node.stars === 0 && !node.completed)).toBe(true);
  });

  it('unlocks 1-2 after completing 1-1', () => {
    const nodes = createMapNodes({ '1-1': 1 });

    expect(nodes.find((node) => node.id === '1-1')).toMatchObject({
      completed: true,
      stars: 1,
    });
    expect(nodes.find((node) => node.id === '1-2')?.unlocked).toBe(true);
    expect(nodes.find((node) => node.id === '2-1')?.unlocked).toBe(false);
  });

  it('keeps one canonical next-level order and ends after 3-2', () => {
    expect(
      MAP_NODE_DEFINITIONS.slice(0, -1).map((node) => (
        getNextMapNodeDefinition(node.id)?.id
      )),
    ).toEqual(['1-2', '2-1', '2-2', '2-3', '3-1', '3-2']);
    expect(getNextMapNodeDefinition('3-2')).toBeUndefined();
  });

  it('keeps the best star result and formats three star slots', () => {
    const stars = new StarManager(new SaveManager(memoryStorage()));

    stars.awardStars('1-1', 2);
    const lowerScore = stars.awardStars('1-1', 1);
    const cappedScore = stars.awardStars('1-1', 99);

    expect(lowerScore.improved).toBe(false);
    expect(lowerScore.currentStars).toBe(2);
    expect(cappedScore.currentStars).toBe(3);
    expect(stars.formatStars('1-1')).toBe('★★★');
  });

  it('persists a flat level-to-stars object and restores it after reload', () => {
    const storage = memoryStorage();
    new StarManager(new SaveManager(storage)).awardStars('1-1', 3);
    const reloaded = new StarManager(new SaveManager(storage));

    expect(JSON.parse(storage.value() ?? '{}')).toEqual({ '1-1': 3 });
    expect(reloaded.getStars('1-1')).toBe(3);
  });

  it('routes unlocked levels and returns completion data to the map', () => {
    const starts: Array<{ sceneKey: string; data?: object }> = [];
    const navigator: SceneNavigator = {
      start: (sceneKey, data) => starts.push({ sceneKey, data }),
    };
    const router = new LevelRouter(
      navigator,
      new StarManager(new SaveManager(memoryStorage())),
    );

    expect(router.openLevel('1-2')).toBe(false);
    expect(router.openLevel('1-1')).toBe(true);
    const completion = router.completeAndReturnToMap('1-1', 3);

    expect(completion.newlyUnlockedIds).toEqual(['1-2']);
    expect(starts).toEqual([
      { sceneKey: 'OrbitRelayScene', data: { levelId: '1-1' } },
      {
        sceneKey: 'MenuScene',
        data: {
          completedLevelId: '1-1',
          stars: 3,
          newlyUnlockedIds: ['1-2'],
        },
      },
    ]);
  });

  it('falls back to empty progress for malformed saves', () => {
    const saves = new SaveManager(memoryStorage('{'));

    expect(saves.load()).toEqual({});
  });
});
