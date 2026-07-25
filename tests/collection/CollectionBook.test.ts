import { describe, expect, it } from 'vitest';
import { createCollectionCards } from '../../src/collection/CollectionBook';
import { createMapNodes } from '../../src/map/MapNode';

describe('collection book progression', () => {
  it('keeps the first record discoverable and later records locked for a new player', () => {
    const cards = createCollectionCards(createMapNodes({}));

    expect(cards.slice(0, 3).map((card) => card.status)).toEqual([
      'discoverable', 'locked', 'locked',
    ]);
    expect(cards.slice(-2).map((card) => card.status)).toEqual(['future', 'future']);
  });

  it('turns a completed level into a collected record with its saved stars', () => {
    const cards = createCollectionCards(createMapNodes({ '1-1': 3 }));

    expect(cards[0]).toMatchObject({
      levelId: '1-1',
      status: 'collected',
      stars: 3,
      title: '轨道通信钥匙',
    });
    expect(cards[1].status).toBe('discoverable');
  });
});
